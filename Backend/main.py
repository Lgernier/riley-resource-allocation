from fastapi import FastAPI, HTTPException, UploadFile, File, Query, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import pandas as pd
import json
from datetime import datetime
import io
import time
from collections import defaultdict
from pathlib import Path

from config import settings
from database import (
    load_state,
    save_state,
    rebuild_teams_from_employees,
    DEFAULT_TEAMS,
    ai_usage_snapshot,
    increment_ai_usage,
    get_ai_usage,
    current_month_period,
)
from llm_provider import call_llm, provider_status, PROVIDER_MODELS, DEFAULT_MODELS, server_api_key
from ollama_agent import (
    check_ollama_connection,
    list_available_models,
    run_agent_loop,
    build_tool_registry,
)

app = FastAPI(
    title="RILEY - Resource Intelligence & Learning System",
    description="AI-powered resource allocation — portfolio-ready (demo + BYOK)",
    version="2.1.0",
)

# CORS — set CORS_ORIGINS for Netlify in production
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list(),
    allow_credentials=settings.cors_allow_credentials,
    allow_methods=settings.cors_allow_methods,
    allow_headers=settings.cors_allow_headers + [
        "X-API-Key",
        "X-AI-Provider",
        "X-AI-Model",
        "X-Riley-Session",
    ],
)

# Load persisted state (or empty defaults)
employees_db, projects_db, tasks_db, clients_db, allocations_db, teams_db = load_state()

# Runtime AI settings
ai_settings = {
    "provider": settings.ai_provider,
    "model": DEFAULT_MODELS.get(settings.ai_provider, settings.ollama_model),
}

# Simple per-IP AI rate limit
_ai_rate_buckets: Dict[str, List[float]] = defaultdict(list)

# Pydantic models
class Skill(BaseModel):
    name: str
    level: Optional[str] = "Mid"

class Employee(BaseModel):
    id: Optional[str] = None
    employee_id: Optional[str] = None
    name: Optional[str] = None
    employee_name: Optional[str] = None
    role: str
    skills: Optional[List[Skill]] = []
    skill_tags: Optional[str] = None
    capacity_hours: Optional[int] = 40
    capacity_hours_per_week: Optional[int] = 40
    allocated_hours: Optional[int] = 0
    team: Optional[str] = "Pool"  # Default to Pool
    current_team: Optional[str] = None
    team_name: Optional[str] = None
    email: Optional[str] = None
    projects: Optional[List[str]] = []

class Project(BaseModel):
    id: Optional[str] = None
    name: str
    client: Optional[str] = None
    description: Optional[str] = None
    teams: Optional[List[str]] = []
    total_sold_hours: Optional[int] = 0
    total_allocated_hours: Optional[int] = 0
    status: Optional[str] = "Active"
    start_date: Optional[str] = None
    end_date: Optional[str] = None

class Task(BaseModel):
    id: Optional[str] = None
    name: str
    description: Optional[str] = None
    team: Optional[str] = None
    project_id: Optional[str] = None
    required_skills: Optional[List[str]] = []
    estimated_hours: Optional[float] = 0
    actual_hours: Optional[float] = 0
    status: Optional[str] = "Not Started"
    assigned_to: Optional[str] = None
    due_date: Optional[str] = None
    ai_suggested_hours: Optional[float] = None
    ai_confidence: Optional[float] = None

class AllocationMove(BaseModel):
    from_employee: str
    from_team: str
    to_team: str
    hours: float
    project_id: Optional[str] = None
    reason: Optional[str] = None

class TeamAnalysis(BaseModel):
    team_name: str
    status: str
    utilization: float
    gap: float
    recommendations: List[str]
    ai_powered: Optional[bool] = False
    answer: Optional[str] = None
    steps: Optional[List[Dict[str, Any]]] = None
    provider: Optional[str] = None
    model: Optional[str] = None
    ai_usage: Optional[Dict[str, Any]] = None

class TaskEstimateRequest(BaseModel):
    task_name: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None
    team: Optional[str] = None
    required_skills: Optional[List[str]] = []
    complexity: Optional[str] = "Medium"

class AIChatRequest(BaseModel):
    message: str
    mode: Optional[str] = "suggest"
    project_id: Optional[str] = None
    history: Optional[List[Dict[str, str]]] = None
    provider: Optional[str] = None
    model: Optional[str] = None
    api_key: Optional[str] = None

class AIModelRequest(BaseModel):
    model: str
    provider: Optional[str] = None

class AIProviderRequest(BaseModel):
    provider: str
    model: Optional[str] = None

def persist() -> None:
    """Flush current state to SQLite."""
    save_state(employees_db, projects_db, tasks_db, clients_db, allocations_db, teams_db)

SITE_LIMIT_MESSAGE = (
    "Full features are available next month, or upload your own API key in Integrations "
    "to keep testing the demo."
)
SESSION_LIMIT_MESSAGE = (
    "This browser session has used its demo AI allowance. "
    + SITE_LIMIT_MESSAGE
)
IP_LIMIT_MESSAGE = (
    "Your monthly demo AI allowance is used up. "
    + SITE_LIMIT_MESSAGE
)


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _session_id(request: Request) -> Optional[str]:
    raw = (request.headers.get("X-Riley-Session") or "").strip()
    if not raw:
        return None
    # Keep scope keys short/safe
    return "".join(ch for ch in raw[:64] if ch.isalnum() or ch in "-_")


def _using_byok(api_key: Optional[str]) -> bool:
    """Visitor-supplied key bypasses hosted monthly budgets."""
    if not api_key:
        return False
    server_keys = {
        settings.anthropic_api_key,
        settings.openai_api_key,
        settings.groq_api_key,
    }
    server_keys.discard(None)
    server_keys.discard("")
    return api_key not in server_keys


def _check_ai_rate_limit(request: Request, api_key: Optional[str] = None) -> None:
    ip = _client_ip(request)
    now = time.time()
    window = 60.0
    bucket = _ai_rate_buckets[ip]
    _ai_rate_buckets[ip] = [t for t in bucket if now - t < window]
    if len(_ai_rate_buckets[ip]) >= settings.ai_rate_limit_per_minute:
        raise HTTPException(
            status_code=429,
            detail={
                "code": "RATE_LIMIT",
                "message": "AI rate limit exceeded. Try again in a minute.",
            },
        )
    _ai_rate_buckets[ip].append(now)

    # BYOK visitors pay for their own tokens — skip hosted monthly budgets
    if _using_byok(api_key):
        return

    period = current_month_period()
    session_id = _session_id(request)

    global_limit = settings.ai_monthly_call_limit
    if global_limit > 0:
        used = get_ai_usage(period, "global")
        if used >= global_limit:
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "SITE_MONTHLY_LIMIT",
                    "message": SITE_LIMIT_MESSAGE,
                    "period": period,
                    "limit": global_limit,
                },
            )

    ip_limit = settings.ai_monthly_call_limit_per_ip
    if ip_limit > 0:
        ip_used = get_ai_usage(period, f"ip:{ip}")
        if ip_used >= ip_limit:
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "IP_MONTHLY_LIMIT",
                    "message": IP_LIMIT_MESSAGE,
                    "period": period,
                    "limit": ip_limit,
                },
            )

    session_limit = settings.ai_monthly_call_limit_per_session
    if session_id and session_limit > 0:
        session_used = get_ai_usage(period, f"session:{session_id}")
        if session_used >= session_limit:
            raise HTTPException(
                status_code=429,
                detail={
                    "code": "SESSION_LIMIT",
                    "message": SESSION_LIMIT_MESSAGE,
                    "period": period,
                    "limit": session_limit,
                },
            )


def _record_ai_call(request: Request) -> Dict[str, Any]:
    ip = _client_ip(request)
    session_id = _session_id(request)
    increment_ai_usage("global")
    increment_ai_usage(f"ip:{ip}")
    if session_id:
        increment_ai_usage(f"session:{session_id}")
    return ai_usage_snapshot(ip, session_id)

def _resolve_provider(requested: Optional[str] = None) -> str:
    return (requested or ai_settings.get("provider") or settings.ai_provider or "anthropic").lower()


def _enforce_ai_message_guardrails(text: Optional[str]) -> str:
    content = (text or "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Message is required.")
    max_chars = settings.ai_max_message_chars
    if max_chars > 0 and len(content) > max_chars:
        raise HTTPException(
            status_code=400,
            detail=f"Message too long (max {max_chars} characters).",
        )
    return content

def _seed_csv_paths() -> tuple:
    """Resolve seed CSV paths (Backend/data with Frontend/public fallbacks)."""
    base = Path(__file__).resolve().parent
    emp_path = base / settings.seed_employees_csv
    proj_path = base / settings.seed_projects_csv
    if not emp_path.exists():
        alt = base.parent / "Frontend" / "public" / "sample_employees.csv"
        if alt.exists():
            emp_path = alt
    if not proj_path.exists():
        alt = base.parent / "Frontend" / "public" / "sample_projects.csv"
        if alt.exists():
            proj_path = alt
    return emp_path, proj_path


def _load_seed_employees_from_csv(emp_path: Path) -> int:
    if not emp_path.exists():
        return 0
    df = pd.read_csv(emp_path)
    added = 0
    for _, row in df.iterrows():
        emp_id = str(row.get("employee_id") or f"E{len(employees_db)+1:03d}")
        if emp_id in employees_db:
            continue
        team = row.get("team") or infer_team_from_role(str(row.get("role", "")))
        skill_tags = str(row.get("skill_tags", "") or "")
        skills = [{"name": s.strip(), "level": "Mid"} for s in skill_tags.replace(";", ",").split(",") if s.strip()]
        employees_db[emp_id] = {
            "id": emp_id,
            "employee_id": emp_id,
            "name": row.get("employee_name") or row.get("name"),
            "employee_name": row.get("employee_name") or row.get("name"),
            "role": row.get("role", "Specialist"),
            "skills": skills,
            "skill_tags": skill_tags,
            "capacity_hours": int(row.get("capacity_hours_per_week", 40) or 40),
            "capacity_hours_per_week": int(row.get("capacity_hours_per_week", 40) or 40),
            "allocated_hours": int(row.get("allocated_hours", 0) or 0),
            "team": team,
            "current_team": team,
            "team_name": team,
            "email": row.get("email"),
            "projects": [],
        }
        added += 1
    return added


def _load_seed_projects_from_csv(proj_path: Path) -> int:
    if not proj_path.exists():
        return 0
    df = pd.read_csv(proj_path)
    touched = 0
    for _, row in df.iterrows():
        pid = str(row.get("project_id") or row.get("id"))
        if pid not in projects_db:
            projects_db[pid] = {
                "id": pid,
                "name": row.get("project_name") or row.get("name"),
                "client": row.get("client"),
                "description": None,
                "teams": [],
                "total_sold_hours": 0,
                "total_allocated_hours": 0,
                "status": "Active",
                "start_date": None,
                "end_date": None,
            }
            touched += 1
        role = str(row.get("role_required", "")).lower()
        team = infer_team_from_role(role)
        if team not in projects_db[pid]["teams"] and team != "Pool":
            projects_db[pid]["teams"].append(team)
        projects_db[pid]["total_sold_hours"] += int(float(row.get("hours_sold", 0) or 0))
    return touched


def _ensure_seed_data() -> bool:
    """Load demo CSV data for any empty collection (handles partial DB + Render restarts)."""
    if not settings.seed_on_startup:
        return False
    emp_path, proj_path = _seed_csv_paths()
    changed = False
    if not employees_db:
        changed = _load_seed_employees_from_csv(emp_path) > 0 or changed
    if not projects_db:
        changed = _load_seed_projects_from_csv(proj_path) > 0 or changed
    if changed:
        rebuild_teams_from_employees(employees_db, teams_db)
        persist()
    return changed


@app.on_event("startup")
async def on_startup():
    _ensure_seed_data()

# Runtime AI settings kept above; remove duplicate if present later

ROLE_TEAM_MAP = {
    "seo": "SEO",
    "sem": "SEM",
    "social": "Paid Social",
    "paid social": "Paid Social",
    "data": "Data/Analysis",
    "analyst": "Data/Analysis",
    "engineer": "Engineering",
    "developer": "Engineering",
    "devops": "Engineering",
    "design": "Design",
    "ux": "Design",
    "ui": "Design",
    "qa": "Engineering",
    "project manager": "Pool",
    "writer": "SEO",
    "content": "SEO",
}

def infer_team_from_role(role: str) -> str:
    if not role:
        return "Pool"
    role_lower = str(role).lower()
    for key, team in ROLE_TEAM_MAP.items():
        if key in role_lower:
            return team
    return "Pool"

# Seed when empty (after helpers exist) — covers cold starts
_ensure_seed_data()

def stable_metric(seed: str, min_val: float, max_val: float) -> float:
    h = sum(ord(c) for c in seed) % 1000
    return min_val + (h / 1000) * (max_val - min_val)

def estimate_task_hours(payload: TaskEstimateRequest) -> Dict[str, Any]:
    complexity = (payload.complexity or "Medium").lower()
    base = {"low": 4.0, "medium": 8.0, "high": 16.0}.get(complexity, 8.0)
    skill_bonus = min(len(payload.required_skills or []) * 1.5, 12.0)
    desc_bonus = min(len(payload.description or "") / 80, 8.0)
    estimated = round(min(base + skill_bonus + desc_bonus, 80.0), 1)
    return {
        "estimated_hours": estimated,
        "confidence": 0.82,
        "reasoning": f"Rule-based estimate for {complexity} complexity with {len(payload.required_skills or [])} skills",
        "recommended_skills": payload.required_skills or [],
    }

def suggest_project_allocations(project_id: str) -> Dict[str, Any]:
    if project_id not in projects_db:
        raise HTTPException(status_code=404, detail="Project not found")
    project = projects_db[project_id]
    needed_teams = project.get("teams") or []
    sold = project.get("total_sold_hours", 0) or 0
    allocated = project.get("total_allocated_hours", 0) or 0
    gap = max(sold - allocated, 0)
    moves = []
    hours_per_team = gap / max(len(needed_teams), 1) if gap else 8

    pool = [
        emp for emp in employees_db.values()
        if emp.get("team") in ("Pool", None, "") or (emp.get("allocated_hours", 0) < emp.get("capacity_hours", 40) * 0.5)
    ]

    for team in needed_teams:
        if not pool:
            break
        candidate = None
        for emp in pool:
            skills = [s.get("name", "").lower() for s in emp.get("skills", [])]
            if team.lower().split("/")[0] in " ".join(skills) or team.lower() in emp.get("role", "").lower():
                candidate = emp
                break
        if not candidate:
            candidate = pool[0]
        pool.remove(candidate)
        hours = min(hours_per_team or 8, candidate.get("capacity_hours", 40) - candidate.get("allocated_hours", 0))
        if hours <= 0:
            hours = 8
        moves.append({
            "from_employee": candidate.get("name") or candidate.get("employee_name"),
            "from_team": candidate.get("team") or "Pool",
            "to_team": team,
            "hours": round(hours, 1),
            "project_id": project_id,
            "reason": f"Skill/role match for {team} on {project.get('name')}",
            "confidence": 0.85,
        })

    return {
        "project_id": project_id,
        "project_name": project.get("name"),
        "suggested_moves": moves,
        "summary": {
            "total_moves": len(moves),
            "hours_gap": gap,
            "teams_needed": needed_teams,
        },
    }

def _analyze_team_dict(team_name: str) -> Dict[str, Any]:
    if team_name not in teams_db:
        return {"error": f"Team not found: {team_name}"}
    team_members = [
        emp for emp in employees_db.values()
        if emp.get("team") == team_name
        or emp.get("current_team") == team_name
        or emp.get("team_name") == team_name
    ]
    total_capacity = sum(emp.get("capacity_hours", 40) for emp in team_members)
    total_allocated = sum(emp.get("allocated_hours", 0) for emp in team_members)
    utilization = total_allocated / total_capacity if total_capacity > 0 else 0
    if utilization > 1.0:
        status = "Overstaffed"
    elif utilization > 0.85:
        status = "At Capacity"
    elif utilization > 0.6:
        status = "Optimal"
    elif utilization > 0.3:
        status = "Underutilized"
    else:
        status = "Understaffed"
    gap = total_capacity - total_allocated
    recommendations = []
    if utilization > 1.0:
        recommendations.append(f"Team is over capacity by {int(abs(gap))} hours")
        recommendations.append("Consider redistributing work to teams with capacity")
    elif utilization < 0.5:
        recommendations.append(f"Team has {int(gap)} hours of available capacity")
    return {
        "team_name": team_name,
        "status": status,
        "utilization": round(utilization, 3),
        "gap_hours": gap,
        "member_count": len(team_members),
        "total_capacity": total_capacity,
        "total_allocated": total_allocated,
        "recommendations": recommendations,
    }

def _skills_gap_dict() -> Dict[str, Any]:
    required_skills = defaultdict(int)
    available_skills = defaultdict(int)
    for project in projects_db.values():
        for team in project.get("teams", []):
            required_skills[team] += max(
                project.get("total_sold_hours", 0) // max(len(project.get("teams", [])), 1), 0
            )
    for emp in employees_db.values():
        for skill in emp.get("skills", []):
            available_skills[skill.get("name", "General")] += 1
    gaps = []
    for skill, demand in required_skills.items():
        supply = available_skills.get(skill, 0)
        if demand > supply * 40:
            gaps.append({
                "skill": skill,
                "demand_hours": demand,
                "available_people": supply,
                "gap_severity": "High" if demand > supply * 80 else "Medium",
            })
    return {
        "skills_analysis": {
            "gaps": gaps,
            "total_employees": len(employees_db),
            "total_projects": len(projects_db),
        }
    }

def _utilization_dict() -> Dict[str, Any]:
    by_team = {}
    total_capacity = 0
    total_allocated = 0
    for team_name in teams_db.keys():
        if team_name == "Pool":
            continue
        team_members = [
            emp for emp in employees_db.values()
            if emp.get("team") == team_name
            or emp.get("current_team") == team_name
            or emp.get("team_name") == team_name
        ]
        team_capacity = sum(emp.get("capacity_hours", 40) for emp in team_members)
        team_allocated = sum(emp.get("allocated_hours", 0) for emp in team_members)
        by_team[team_name] = {
            "capacity": team_capacity,
            "allocated": team_allocated,
            "utilization": team_allocated / team_capacity if team_capacity > 0 else 0,
            "member_count": len(team_members),
        }
        total_capacity += team_capacity
        total_allocated += team_allocated
    return {
        "overall": {
            "total_capacity": total_capacity,
            "total_allocated": total_allocated,
            "utilization": total_allocated / total_capacity if total_capacity > 0 else 0,
        },
        "by_team": by_team,
    }

def _get_ai_tool_registry():
    return build_tool_registry(
        employees_db,
        projects_db,
        teams_db,
        suggest_project_allocations,
        _analyze_team_dict,
        _utilization_dict,
        _skills_gap_dict,
    )

def _resolve_ai_model(requested: Optional[str] = None, provider: Optional[str] = None) -> str:
    if requested:
        return requested
    prov = _resolve_provider(provider)
    return ai_settings.get("model") or DEFAULT_MODELS.get(prov) or settings.ollama_model

def _make_chat_fn(provider: str, api_key: Optional[str]):
    def chat_fn(model: str, messages: List[Dict[str, str]]) -> str:
        return call_llm(provider, model, messages, api_key=api_key)
    return chat_fn

def _teams_list() -> List[Dict[str, Any]]:
    teams_list = []
    for team_name in teams_db.keys():
        if team_name == "Pool":
            continue
        team_members = [
            emp for emp in employees_db.values()
            if emp.get("team") == team_name
            or emp.get("current_team") == team_name
            or emp.get("team_name") == team_name
        ]
        total_capacity = sum(emp.get("capacity_hours", 40) for emp in team_members)
        total_allocated = sum(emp.get("allocated_hours", 0) for emp in team_members)
        teams_list.append({
            "name": team_name,
            "members": [emp.get("id") or emp.get("employee_id") for emp in team_members],
            "member_count": len(team_members),
            "total_capacity": total_capacity,
            "total_allocated": total_allocated,
            "utilization": total_allocated / total_capacity if total_capacity > 0 else 0,
        })
    return teams_list


@app.get("/health")
async def health_check(request: Request):
    provider = _resolve_provider()
    ip = _client_ip(request)
    session_id = _session_id(request)
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "ai_provider": provider,
        "ai_model": ai_settings.get("model"),
        "ollama_connected": check_ollama_connection() if provider == "ollama" else False,
        "employees": len(employees_db),
        "projects": len(projects_db),
        "demo_data_ready": len(employees_db) > 0 and len(projects_db) > 0,
        "seed_on_startup": settings.seed_on_startup,
        "portfolio_mode": True,
        "ai_usage": ai_usage_snapshot(ip, session_id),
    }


@app.get("/bootstrap")
async def bootstrap_data():
    """Single payload for initial SPA load (employees, projects, teams, dashboard stats)."""
    if not employees_db or not projects_db:
        _ensure_seed_data()
    return {
        "employees": list(employees_db.values()),
        "projects": list(projects_db.values()),
        "teams": _teams_list(),
        "utilization": _utilization_dict(),
        "tasks": list(tasks_db.values()),
        "allocations_history": list(reversed(allocations_db[-50:])),
        "demo_data_ready": len(employees_db) > 0 and len(projects_db) > 0,
    }

# Employee endpoints with team support
@app.get("/employees")
async def get_employees(team: Optional[str] = None):
    if not employees_db:
        _ensure_seed_data()
    employees_list = list(employees_db.values())
    
    # Filter by team if specified
    if team:
        employees_list = [
            emp for emp in employees_list 
            if emp.get("team") == team or 
               emp.get("current_team") == team or
               emp.get("team_name") == team
        ]
    
    return employees_list

@app.get("/employees/{employee_id}")
async def get_employee(employee_id: str):
    if employee_id in employees_db:
        return employees_db[employee_id]
    
    # Try to find by employee_id field
    for emp in employees_db.values():
        if emp.get("employee_id") == employee_id:
            return emp
    
    raise HTTPException(status_code=404, detail="Employee not found")

@app.post("/employees")
async def create_employee(employee: Employee):
    # Generate ID if not provided
    emp_id = employee.id or employee.employee_id or f"E{len(employees_db) + 1:03d}"
    
    # Process skills
    skills = []
    if employee.skill_tags:
        for skill in employee.skill_tags.split(","):
            skills.append({"name": skill.strip(), "level": "Mid"})
    elif employee.skills:
        skills = [{"name": s.name, "level": s.level} for s in employee.skills]
    
    # Normalize team assignment
    team = employee.team or employee.current_team or employee.team_name or "Pool"
    
    emp_data = {
        "id": emp_id,
        "employee_id": emp_id,
        "name": employee.name or employee.employee_name,
        "employee_name": employee.name or employee.employee_name,
        "role": employee.role,
        "skills": skills,
        "capacity_hours": employee.capacity_hours or employee.capacity_hours_per_week or 40,
        "capacity_hours_per_week": employee.capacity_hours or employee.capacity_hours_per_week or 40,
        "allocated_hours": employee.allocated_hours or 0,
        "team": team,
        "current_team": team,
        "team_name": team,
        "email": employee.email,
        "projects": employee.projects or []
    }
    
    employees_db[emp_id] = emp_data
    
    # Update team membership
    if team in teams_db:
        if emp_id not in teams_db[team]["members"]:
            teams_db[team]["members"].append(emp_id)
            teams_db[team]["capacity"] += emp_data["capacity_hours"]
            teams_db[team]["allocated"] += emp_data["allocated_hours"]
    
    persist()
    return emp_data

@app.put("/employees/{employee_id}")
async def update_employee(employee_id: str, employee: Employee):
    # Find the employee
    emp_data = None
    emp_key = None
    
    if employee_id in employees_db:
        emp_data = employees_db[employee_id]
        emp_key = employee_id
    else:
        # Try to find by employee_id field
        for key, emp in employees_db.items():
            if emp.get("employee_id") == employee_id or emp.get("name") == employee_id:
                emp_data = emp
                emp_key = key
                break
    
    if not emp_data:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    # Get old team
    old_team = emp_data.get("team") or emp_data.get("current_team") or "Pool"
    
    # Update employee data
    update_data = employee.dict(exclude_unset=True)
    
    # Handle team changes
    new_team = update_data.get("team") or update_data.get("current_team") or update_data.get("team_name")
    
    if new_team and new_team != old_team:
        # Remove from old team
        if old_team in teams_db and emp_key in teams_db[old_team]["members"]:
            teams_db[old_team]["members"].remove(emp_key)
            teams_db[old_team]["capacity"] -= emp_data.get("capacity_hours", 40)
            teams_db[old_team]["allocated"] -= emp_data.get("allocated_hours", 0)
        
        # Add to new team
        if new_team in teams_db:
            if emp_key not in teams_db[new_team]["members"]:
                teams_db[new_team]["members"].append(emp_key)
                teams_db[new_team]["capacity"] += update_data.get("capacity_hours", emp_data.get("capacity_hours", 40))
                teams_db[new_team]["allocated"] += update_data.get("allocated_hours", emp_data.get("allocated_hours", 0))
        
        # Update all team fields
        update_data["team"] = new_team
        update_data["current_team"] = new_team
        update_data["team_name"] = new_team
    
    # Merge updates
    emp_data.update(update_data)
    employees_db[emp_key] = emp_data
    persist()
    return emp_data

@app.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str):
    if employee_id in employees_db:
        emp = employees_db[employee_id]
        
        # Remove from team
        team = emp.get("team") or emp.get("current_team") or "Pool"
        if team in teams_db and employee_id in teams_db[team]["members"]:
            teams_db[team]["members"].remove(employee_id)
            teams_db[team]["capacity"] -= emp.get("capacity_hours", 40)
            teams_db[team]["allocated"] -= emp.get("allocated_hours", 0)
        
        del employees_db[employee_id]
        persist()
        return {"message": "Employee deleted"}
    
    raise HTTPException(status_code=404, detail="Employee not found")

@app.get("/employees/pool/available")
async def get_available_pool():
    """Get employees in the resource pool (not assigned to teams)"""
    pool_employees = [
        emp for emp in employees_db.values()
        if emp.get("team") == "Pool" or 
           emp.get("team") is None or
           emp.get("team") == "" or
           (emp.get("allocated_hours", 0) == 0 and emp.get("team") not in ["SEO", "SEM", "Paid Social", "Data/Analysis", "Engineering", "Design"])
    ]
    return pool_employees

# Teams endpoints
@app.get("/teams")
async def get_teams():
    if not employees_db:
        _ensure_seed_data()
    return _teams_list()

@app.get("/teams/{team_name}")
async def get_team(team_name: str):
    if team_name not in teams_db:
        raise HTTPException(status_code=404, detail="Team not found")
    
    team_members = [
        emp for emp in employees_db.values()
        if emp.get("team") == team_name or 
           emp.get("current_team") == team_name or
           emp.get("team_name") == team_name
    ]
    
    total_capacity = sum(emp.get("capacity_hours", 40) for emp in team_members)
    total_allocated = sum(emp.get("allocated_hours", 0) for emp in team_members)
    
    return {
        "name": team_name,
        "members": team_members,
        "member_count": len(team_members),
        "total_capacity": total_capacity,
        "total_allocated": total_allocated,
        "utilization": total_allocated / total_capacity if total_capacity > 0 else 0
    }

@app.post("/teams/{team_name}/analyze")
async def analyze_team(
    team_name: str,
    request: Request,
    use_ai: bool = Query(True),
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    x_ai_provider: Optional[str] = Header(None, alias="X-AI-Provider"),
    x_ai_model: Optional[str] = Header(None, alias="X-AI-Model"),
):
    """LLM-backed team analysis (falls back to rule-based when demo/offline/limit)."""
    if team_name not in teams_db:
        raise HTTPException(status_code=404, detail="Team not found")

    base = _analyze_team_dict(team_name)
    provider = _resolve_provider(x_ai_provider)
    model = _resolve_ai_model(x_ai_model, provider=provider)
    api_key = x_api_key
    gap = float(base.get("gap_hours", base.get("gap", 0)) or 0)

    if not use_ai or provider == "demo":
        return TeamAnalysis(
            team_name=base["team_name"],
            status=base["status"],
            utilization=base["utilization"],
            gap=gap,
            recommendations=base["recommendations"],
            ai_powered=False,
            provider=provider,
            model="rule-based",
        )

    _check_ai_rate_limit(request, api_key=api_key)
    usage = _record_ai_call(request)

    if provider == "ollama" and not check_ollama_connection():
        return TeamAnalysis(
            team_name=base["team_name"],
            status=base["status"],
            utilization=base["utilization"],
            gap=gap,
            recommendations=base["recommendations"],
            ai_powered=False,
            provider=provider,
            model=model,
            ai_usage=usage,
        )

    if provider in ("openai", "groq", "anthropic") and not (api_key or server_api_key(provider)):
        return TeamAnalysis(
            team_name=base["team_name"],
            status=base["status"],
            utilization=base["utilization"],
            gap=gap,
            recommendations=base["recommendations"]
            + ["Add an API key in Integrations for LLM analysis."],
            ai_powered=False,
            provider=provider,
            model=model,
            ai_usage=usage,
        )

    prompt = (
        f"Analyze team '{team_name}' capacity and staffing. "
        "Use analyze_team and list_employees tools. "
        "Return concrete recommendations for reallocations or hiring."
    )
    result = run_agent_loop(
        prompt,
        model,
        _get_ai_tool_registry(),
        mode="suggest",
        context={"team": team_name},
        chat_fn=_make_chat_fn(provider, api_key),
        provider=provider,
    )
    answer = (result.get("answer") or "").strip()
    recommendations = list(base["recommendations"])
    if answer:
        recommendations = [answer] + recommendations[:2]

    return TeamAnalysis(
        team_name=base["team_name"],
        status=base["status"],
        utilization=base["utilization"],
        gap=gap,
        recommendations=recommendations,
        ai_powered=True,
        answer=answer,
        steps=result.get("steps") or [],
        provider=provider,
        model=result.get("model") or model,
        ai_usage=usage,
    )

# Allocation endpoints
@app.post("/allocate/apply")
async def apply_allocation(move: AllocationMove):
    """Apply a resource allocation move"""
    # Find the employee
    employee = None
    emp_key = None
    
    for key, emp in employees_db.items():
        if (emp.get("name") == move.from_employee or 
            emp.get("employee_name") == move.from_employee or
            emp.get("id") == move.from_employee or
            emp.get("employee_id") == move.from_employee):
            employee = emp
            emp_key = key
            break
    
    if not employee:
        raise HTTPException(status_code=404, detail=f"Employee {move.from_employee} not found")
    
    # Update employee's team and hours
    old_team = employee.get("team") or employee.get("current_team") or "Pool"
    
    # Remove from old team
    if old_team in teams_db and emp_key in teams_db[old_team]["members"]:
        teams_db[old_team]["members"].remove(emp_key)
        teams_db[old_team]["capacity"] -= employee.get("capacity_hours", 40)
        teams_db[old_team]["allocated"] -= employee.get("allocated_hours", 0)
    
    # Update employee
    employee["team"] = move.to_team
    employee["current_team"] = move.to_team
    employee["team_name"] = move.to_team
    employee["allocated_hours"] = move.hours
    
    # Add to new team
    if move.to_team in teams_db:
        if emp_key not in teams_db[move.to_team]["members"]:
            teams_db[move.to_team]["members"].append(emp_key)
            teams_db[move.to_team]["capacity"] += employee.get("capacity_hours", 40)
            teams_db[move.to_team]["allocated"] += move.hours
    
    # Update in database
    employees_db[emp_key] = employee
    
    # Record allocation
    allocations_db.append({
        "employee": move.from_employee,
        "from_team": old_team,
        "to_team": move.to_team,
        "hours": move.hours,
        "project_id": move.project_id,
        "timestamp": datetime.now().isoformat()
    })

    if move.project_id and move.project_id in projects_db:
        projects_db[move.project_id]["total_allocated_hours"] = (
            projects_db[move.project_id].get("total_allocated_hours", 0) + move.hours
        )
    
    persist()
    return {
        "success": True,
        "message": f"Moved {move.from_employee} from {old_team} to {move.to_team}",
        "employee": employee
    }

# CSV Upload endpoints
@app.post("/upload/employees")
async def upload_employees_csv(file: UploadFile = File(...), replace: bool = Query(False)):
    """Upload employees from CSV. Pass replace=true to clear existing employees first."""
    if replace:
        employees_db.clear()
        for team_name in teams_db:
            teams_db[team_name]["members"] = []
            teams_db[team_name]["capacity"] = 0
            teams_db[team_name]["allocated"] = 0

    content = await file.read()
    df = pd.read_csv(io.StringIO(content.decode('utf-8')))
    
    count = 0
    for _, row in df.iterrows():
        # Determine team (default to Pool if not specified)
        team = row.get('team', row.get('current_team', row.get('team_name', 'Pool')))
        if pd.isna(team) or team == '':
            team = infer_team_from_role(row.get('role', ''))
        
        employee = Employee(
            employee_id=row.get('employee_id'),
            name=row.get('employee_name', row.get('name')),
            employee_name=row.get('employee_name', row.get('name')),
            role=row['role'],
            skill_tags=row.get('skill_tags', ''),
            capacity_hours=int(row.get('capacity_hours_per_week', row.get('capacity_hours', 40))),
            capacity_hours_per_week=int(row.get('capacity_hours_per_week', row.get('capacity_hours', 40))),
            allocated_hours=int(row.get('allocated_hours', 0)),
            team=team,
            current_team=team,
            team_name=team,
            email=row.get('email')
        )
        
        await create_employee(employee)
        count += 1
    
    rebuild_teams_from_employees(employees_db, teams_db)
    persist()
    return {"message": f"Successfully imported {count} employees", "count": count}

@app.post("/upload/projects")
async def upload_projects_csv(file: UploadFile = File(...)):
    """Upload projects from CSV"""
    content = await file.read()
    df = pd.read_csv(io.StringIO(content.decode('utf-8')))
    
    projects_created = {}
    
    for _, row in df.iterrows():
        project_id = row.get('project_id', f"P{len(projects_db) + 1:03d}")
        
        if project_id not in projects_created:
            project = Project(
                id=project_id,
                name=row['project_name'],
                client=row.get('client'),
                teams=[],
                total_sold_hours=0
            )
            projects_created[project_id] = project.dict()
            projects_db[project_id] = project.dict()
        
        # Add hours and teams
        if 'hours_sold' in row:
            projects_db[project_id]['total_sold_hours'] += int(row['hours_sold'])
        
        # Add team if role_required maps to a team
        if 'role_required' in row:
            role = row['role_required']
            # Map roles to teams (simplified logic)
            team_mapping = {
                'SEO': 'SEO',
                'SEM': 'SEM',
                'Social': 'Paid Social',
                'Data': 'Data/Analysis',
                'Engineer': 'Engineering',
                'Design': 'Design'
            }
            for key, team in team_mapping.items():
                if key.lower() in role.lower():
                    if team not in projects_db[project_id]['teams']:
                        projects_db[project_id]['teams'].append(team)
                    break
    
    persist()
    return {"message": f"Successfully imported {len(projects_created)} projects", "count": len(projects_created)}

# Projects endpoints
@app.get("/projects")
async def get_projects():
    if not projects_db:
        _ensure_seed_data()
    return list(projects_db.values())

@app.post("/projects")
async def create_project(project: Project):
    project_id = project.id or f"P{len(projects_db) + 1:03d}"
    project_data = project.dict()
    project_data['id'] = project_id
    project_data['created_at'] = datetime.now().isoformat()
    projects_db[project_id] = project_data
    persist()
    return project_data

@app.get("/projects/{project_id}")
async def get_project(project_id: str):
    if project_id not in projects_db:
        raise HTTPException(status_code=404, detail="Project not found")
    return projects_db[project_id]

@app.put("/projects/{project_id}")
async def update_project(project_id: str, project: Project):
    if project_id not in projects_db:
        raise HTTPException(status_code=404, detail="Project not found")
    project_data = {**projects_db[project_id], **project.dict(exclude_unset=True)}
    project_data['id'] = project_id
    projects_db[project_id] = project_data
    persist()
    return project_data

@app.delete("/projects/{project_id}")
async def delete_project(project_id: str):
    if project_id not in projects_db:
        raise HTTPException(status_code=404, detail="Project not found")
    del projects_db[project_id]
    persist()
    return {"message": "Project deleted", "id": project_id}

# Tasks endpoints  
@app.get("/tasks")
async def get_tasks():
    return list(tasks_db.values())

@app.post("/tasks")
async def create_task(task: Task):
    task_id = task.id or f"T{len(tasks_db) + 1:03d}"
    task_data = task.dict()
    task_data['id'] = task_id
    task_data['created_at'] = datetime.now().isoformat()
    tasks_db[task_id] = task_data
    return task_data

@app.post("/tasks/estimate")
async def estimate_task(payload: TaskEstimateRequest):
    return estimate_task_hours(payload)

@app.put("/tasks/{task_id}/assign")
async def assign_task(task_id: str, employee_id: str = Query(...)):
    if task_id not in tasks_db:
        raise HTTPException(status_code=404, detail="Task not found")
    emp = employees_db.get(employee_id)
    if not emp:
        for e in employees_db.values():
            if e.get("employee_id") == employee_id or e.get("name") == employee_id:
                emp = e
                break
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    tasks_db[task_id]["assigned_to"] = emp.get("name") or emp.get("employee_name")
    tasks_db[task_id]["status"] = "In Progress"
    return tasks_db[task_id]

# Reports endpoints
@app.get("/reports/utilization")
async def get_utilization_report():
    """Get utilization report for all teams and employees"""
    by_team = {}
    by_employee = {}
    
    total_capacity = 0
    total_allocated = 0
    
    # Calculate by team
    for team_name in teams_db.keys():
        if team_name != "Pool":
            team_members = [
                emp for emp in employees_db.values()
                if emp.get("team") == team_name or 
                   emp.get("current_team") == team_name or
                   emp.get("team_name") == team_name
            ]
            
            team_capacity = sum(emp.get("capacity_hours", 40) for emp in team_members)
            team_allocated = sum(emp.get("allocated_hours", 0) for emp in team_members)
            
            by_team[team_name] = {
                "capacity": team_capacity,
                "allocated": team_allocated,
                "utilization": team_allocated / team_capacity if team_capacity > 0 else 0,
                "member_count": len(team_members)
            }
            
            total_capacity += team_capacity
            total_allocated += team_allocated
    
    # Calculate by employee
    for emp_id, emp in employees_db.items():
        capacity = emp.get("capacity_hours", 40)
        allocated = emp.get("allocated_hours", 0)
        by_employee[emp_id] = {
            "name": emp.get("name") or emp.get("employee_name"),
            "team": emp.get("team") or emp.get("current_team") or "Pool",
            "capacity": capacity,
            "allocated": allocated,
            "utilization": allocated / capacity if capacity > 0 else 0
        }
    
    return {
        "overall": {
            "total_capacity": total_capacity,
            "total_allocated": total_allocated,
            "utilization": total_allocated / total_capacity if total_capacity > 0 else 0
        },
        "by_team": by_team,
        "by_employee": by_employee
    }

@app.get("/reports/skills-gap")
async def get_skills_gap_report():
    required_skills = defaultdict(int)
    available_skills = defaultdict(int)

    for project in projects_db.values():
        for team in project.get("teams", []):
            required_skills[team] += max(project.get("total_sold_hours", 0) // max(len(project.get("teams", [])), 1), 0)

    for emp in employees_db.values():
        for skill in emp.get("skills", []):
            available_skills[skill.get("name", "General")] += 1

    gaps = []
    for skill, demand in required_skills.items():
        supply = available_skills.get(skill, 0)
        if demand > supply * 40:
            gaps.append({
                "skill": skill,
                "demand_hours": demand,
                "available_people": supply,
                "gap_severity": "High" if demand > supply * 80 else "Medium",
            })

    return {
        "skills_analysis": {
            "gaps": gaps,
            "total_employees": len(employees_db),
            "total_projects": len(projects_db),
        }
    }

@app.post("/allocate/suggest/{project_id}")
async def suggest_allocations(
    project_id: str,
    request: Request,
    use_ai: bool = Query(True),
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    x_ai_provider: Optional[str] = Header(None, alias="X-AI-Provider"),
    x_ai_model: Optional[str] = Header(None, alias="X-AI-Model"),
):
    provider = _resolve_provider(x_ai_provider)
    rule = suggest_project_allocations(project_id)
    if not use_ai or provider == "demo":
        return {**rule, "ai_powered": False, "provider": provider, "model": "rule-based"}

    _check_ai_rate_limit(request, api_key=x_api_key)
    usage = _record_ai_call(request)
    model = _resolve_ai_model(x_ai_model, provider=provider)
    prompt = (
        f"Generate optimal resource allocation moves for project_id={project_id}. "
        "Use suggest_allocations and list_employees tools. Provide specific moves with hours and reasoning."
    )
    try:
        result = run_agent_loop(
            prompt,
            model,
            _get_ai_tool_registry(),
            mode="suggest",
            context={"project_id": project_id},
            chat_fn=_make_chat_fn(provider, x_api_key),
            provider=provider,
        )
        return {
            "project_id": project_id,
            "ai_powered": True,
            "provider": provider,
            "model": result.get("model"),
            "answer": result.get("answer"),
            "steps": result.get("steps", []),
            "suggested_moves": rule.get("suggested_moves", []),
            "summary": rule.get("summary", {}),
            "rule_based": rule,
            "ai_usage": usage,
        }
    except Exception as exc:
        return {
            **rule,
            "ai_powered": False,
            "provider": provider,
            "model": model,
            "error": str(exc)[:300],
            "ai_usage": usage,
        }

# ---- AI endpoints (demo / ollama / openai / groq / anthropic BYOK) ----

@app.get("/ai/status")
async def ai_status(
    request: Request,
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    x_ai_provider: Optional[str] = Header(None, alias="X-AI-Provider"),
):
    provider = _resolve_provider(x_ai_provider)
    status = provider_status(provider, api_key=x_api_key)
    models = status.get("models") or PROVIDER_MODELS.get(provider, [])
    if provider == "ollama":
        models = list_available_models()
    current = _resolve_ai_model(provider=provider)
    ip = _client_ip(request)
    session_id = _session_id(request)
    return {
        "provider": provider,
        "providers": [
            {"id": "anthropic", "label": "Claude (hosted)", "needs_key": False},
            {"id": "demo", "label": "Rule-based (no LLM)", "needs_key": False},
            {"id": "openai", "label": "OpenAI (BYOK)", "needs_key": True},
            {"id": "groq", "label": "Groq (BYOK)", "needs_key": True},
            {"id": "ollama", "label": "Ollama (local)", "needs_key": False},
        ],
        "connected": status.get("connected", False),
        "needs_key": status.get("needs_key", False),
        "has_server_key": status.get("has_server_key", False),
        "ollama_connected": check_ollama_connection(),
        "current_model": current,
        "current_model_available": True,
        "models": models,
        "ollama_base_url": settings.ollama_url.rsplit("/api/", 1)[0],
        "ai_usage": ai_usage_snapshot(ip, session_id),
        "limit_help": SITE_LIMIT_MESSAGE,
    }

@app.get("/ai/models")
async def ai_models(
    x_ai_provider: Optional[str] = Header(None, alias="X-AI-Provider"),
):
    provider = _resolve_provider(x_ai_provider)
    if provider == "ollama":
        models = list_available_models()
    else:
        models = PROVIDER_MODELS.get(provider, [])
    return {"provider": provider, "models": models, "current": _resolve_ai_model(provider=provider)}

@app.put("/ai/provider")
async def set_ai_provider(body: AIProviderRequest):
    provider = body.provider.lower()
    if provider not in ("demo", "ollama", "openai", "groq", "anthropic"):
        raise HTTPException(status_code=400, detail="provider must be demo|ollama|openai|groq|anthropic")
    ai_settings["provider"] = provider
    if body.model:
        ai_settings["model"] = body.model
    else:
        ai_settings["model"] = DEFAULT_MODELS.get(provider, "rule-based")
    return {
        "provider": provider,
        "current_model": ai_settings["model"],
        "message": f"Provider set to {provider}",
    }

@app.put("/ai/model")
async def set_ai_model(body: AIModelRequest):
    if body.provider:
        ai_settings["provider"] = body.provider.lower()
    ai_settings["model"] = body.model
    return {"current_model": body.model, "provider": ai_settings.get("provider"), "message": f"Model set to {body.model}"}

@app.post("/ai/chat")
async def ai_chat(
    body: AIChatRequest,
    request: Request,
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    x_ai_provider: Optional[str] = Header(None, alias="X-AI-Provider"),
    x_ai_model: Optional[str] = Header(None, alias="X-AI-Model"),
):
    _check_ai_rate_limit(request, api_key=body.api_key or x_api_key)
    message = _enforce_ai_message_guardrails(body.message)
    usage = _record_ai_call(request)
    provider = _resolve_provider(body.provider or x_ai_provider)
    model = _resolve_ai_model(body.model or x_ai_model, provider=provider)
    api_key = body.api_key or x_api_key
    context = {}
    if body.project_id:
        context["project_id"] = body.project_id

    if provider == "demo":
        fallback = _fallback_ai_response(message, body.mode, body.project_id)
        return {**fallback, "provider": "demo", "model": "rule-based", "ollama_connected": False, "ai_usage": usage}

    if provider == "ollama" and not check_ollama_connection():
        fallback = _fallback_ai_response(message, body.mode, body.project_id)
        return {**fallback, "provider": provider, "model": model, "ollama_connected": False, "ai_usage": usage}

    if provider in ("openai", "groq", "anthropic") and not (api_key or server_api_key(provider)):
        fallback = _fallback_ai_response(message, body.mode, body.project_id)
        return {
            **fallback,
            "provider": provider,
            "model": model,
            "ollama_connected": False,
            "needs_key": True,
            "ai_usage": usage,
            "answer": (
                f"**{provider.upper()} key required.** Open Integrations, paste your API key "
                f"(stored only in this browser session), then try again.\n\n"
                + fallback.get("answer", "")
            ),
        }

    result = run_agent_loop(
        message,
        model,
        _get_ai_tool_registry(),
        mode=body.mode or "suggest",
        history=body.history,
        context=context or None,
        chat_fn=_make_chat_fn(provider, api_key),
        provider=provider,
    )
    return {
        "answer": result.get("answer"),
        "steps": result.get("steps", []),
        "model": result.get("model"),
        "provider": provider,
        "iterations": result.get("iterations", 0),
        "ollama_connected": provider == "ollama",
        "used_fallback": result.get("used_fallback", False),
        "ai_usage": usage,
    }

@app.post("/ai/allocate")
async def ai_smart_allocate(
    body: AIChatRequest,
    request: Request,
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    x_ai_provider: Optional[str] = Header(None, alias="X-AI-Provider"),
    x_ai_model: Optional[str] = Header(None, alias="X-AI-Model"),
):
    """Dedicated smart allocation with full thinking trace."""
    _check_ai_rate_limit(request, api_key=body.api_key or x_api_key)
    provider = _resolve_provider(body.provider or x_ai_provider)
    model = _resolve_ai_model(body.model or x_ai_model, provider=provider)
    api_key = body.api_key or x_api_key
    project_id = body.project_id
    if not project_id and projects_db:
        project_id = next(iter(projects_db.keys()))
    if body.message and body.message.strip():
        prompt = _enforce_ai_message_guardrails(body.message)
    else:
        prompt = (
            f"Generate optimal staffing allocations for project {project_id}. "
            "Analyze utilization, skills gaps, and pool availability. "
            "Recommend 3-7 concrete hour-level moves."
        )
    usage = _record_ai_call(request)
    rule = suggest_project_allocations(project_id) if project_id and project_id in projects_db else None

    if provider == "demo" or (provider == "ollama" and not check_ollama_connection()):
        return {
            "answer": "Demo / offline mode — showing rule-based allocation.",
            "allocation": rule,
            "rule_based": rule,
            "steps": [{"type": "thinking", "thought": "Using rule-based engine"}],
            "provider": provider,
            "model": model,
            "ollama_connected": False,
            "ai_usage": usage,
        }

    if provider in ("openai", "groq", "anthropic") and not (api_key or server_api_key(provider)):
        return {
            "answer": f"{provider.upper()} API key required. Add it in Integrations (BYOK).",
            "allocation": rule,
            "rule_based": rule,
            "steps": [],
            "provider": provider,
            "model": model,
            "needs_key": True,
            "ollama_connected": False,
            "ai_usage": usage,
        }

    result = run_agent_loop(
        prompt,
        model,
        _get_ai_tool_registry(),
        mode=body.mode or "suggest",
        context={"project_id": project_id} if project_id else None,
        chat_fn=_make_chat_fn(provider, api_key),
        provider=provider,
    )
    return {
        "answer": result.get("answer"),
        "steps": result.get("steps", []),
        "model": result.get("model"),
        "provider": provider,
        "iterations": result.get("iterations", 0),
        "ollama_connected": provider == "ollama",
        "rule_based": rule,
        "ai_usage": usage,
    }

def _fallback_ai_response(message: str, mode: str, project_id: Optional[str]) -> Dict[str, Any]:
    lower = message.lower()
    steps = [{"type": "thinking", "thought": "Using rule-based demo engine"}]
    if "allocat" in lower or "smart" in lower or "optimal" in lower:
        pid = project_id or (next(iter(projects_db.keys())) if projects_db else None)
        if pid:
            data = suggest_project_allocations(pid)
            moves = data.get("suggested_moves", [])
            answer = f"**Rule-based allocation** (demo mode)\n\n"
            answer += f"Project: {data.get('project_name')}\n"
            answer += f"Moves: {len(moves)}\n\n"
            for i, m in enumerate(moves, 1):
                answer += f"{i}. **{m['from_employee']}** → {m['to_team']} ({m['hours']}h)\n   {m.get('reason', '')}\n"
            return {"answer": answer, "steps": steps, "allocation": data}
    if "team" in lower or "capacity" in lower or "utiliz" in lower:
        report = _utilization_dict()
        lines = ["**Team utilization** (demo mode)\n"]
        for team, stats in report.get("by_team", {}).items():
            pct = round(stats["utilization"] * 100)
            lines.append(f"• **{team}**: {pct}% ({stats['allocated']}/{stats['capacity']}h)")
        return {"answer": "\n".join(lines), "steps": steps}
    if "forecast" in lower or "gap" in lower:
        gap = _skills_gap_dict()
        gaps = gap.get("skills_analysis", {}).get("gaps", [])
        lines = ["**Skills gap forecast** (demo mode)\n"]
        for g in gaps[:8]:
            lines.append(f"• **{g['skill']}**: {g['gap_severity']} — {g['demand_hours']}h demand")
        if not gaps:
            lines.append("No critical gaps detected in current data.")
        return {"answer": "\n".join(lines), "steps": steps}
    return {
        "answer": (
            "You're in **demo mode** (free, no API key). I can still run rule-based "
            "allocations and utilization analysis. For full LLM reasoning, open Integrations "
            "and connect OpenAI or Groq with your own API key (BYOK)."
        ),
        "steps": steps,
    }

@app.get("/allocations/history")
async def get_allocations_history():
    return list(reversed(allocations_db[-50:]))

@app.post("/upload/clients")
async def upload_clients_csv(file: UploadFile = File(...)):
    content = await file.read()
    df = pd.read_csv(io.StringIO(content.decode('utf-8')))
    count = 0
    for _, row in df.iterrows():
        client_id = row.get('client_name', row.get('name', f"client_{count + 1}"))
        clients_db[str(client_id)] = {
            "name": row.get('client_name', row.get('name')),
            "industry": row.get('industry'),
            "contact_person": row.get('contact_person'),
            "contact_email": row.get('contact_email'),
            "status": row.get('status', 'Active'),
        }
        count += 1
    return {"message": f"Successfully imported {count} clients", "count": count}

@app.post("/upload/project-teams")
async def upload_project_teams_csv(file: UploadFile = File(...)):
    content = await file.read()
    df = pd.read_csv(io.StringIO(content.decode('utf-8')))
    count = 0
    for _, row in df.iterrows():
        project_id = row.get('project_id')
        if project_id not in projects_db:
            continue
        team_name = row.get('team_name')
        hours = int(row.get('allocated_hours', 0) or 0)
        if team_name and team_name not in projects_db[project_id].get('teams', []):
            projects_db[project_id].setdefault('teams', []).append(team_name)
        metadata = projects_db[project_id].setdefault('metadata', {})
        team_allocations = metadata.setdefault('teamAllocations', {})
        team_allocations[team_name] = {"hours": hours, "team_lead": row.get('team_lead')}
        projects_db[project_id]['total_allocated_hours'] = projects_db[project_id].get('total_allocated_hours', 0) + hours
        count += 1
    return {"message": f"Successfully imported {count} project team rows", "count": count}

@app.post("/upload/tasks")
async def upload_tasks_csv(file: UploadFile = File(...)):
    content = await file.read()
    df = pd.read_csv(io.StringIO(content.decode('utf-8')))
    count = 0
    for _, row in df.iterrows():
        task = Task(
            id=row.get('task_id'),
            name=row.get('task_name', row.get('name', 'Untitled Task')),
            team=row.get('team'),
            project_id=row.get('project_id'),
            estimated_hours=float(row.get('estimated_hours', 0) or 0),
            status=row.get('status', 'Not Started'),
            assigned_to=row.get('assigned_to'),
            due_date=row.get('due_date'),
        )
        await create_task(task)
        count += 1
    return {"message": f"Successfully imported {count} tasks", "count": count}

@app.middleware("http")
async def cache_static_assets(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/assets/") and response.status_code == 200:
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    return response


# ---- Serve built React SPA (portfolio all-in-one on Render) ----
_STATIC_DIR = Path(__file__).resolve().parent / "static"
if _STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(_STATIC_DIR / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def spa_fallback(full_path: str):
        # Don't shadow API routes that somehow miss (safety)
        api_prefixes = (
            "employees", "projects", "teams", "tasks", "allocate", "ai",
            "upload", "reports", "health", "bootstrap", "docs", "openapi.json", "redoc",
        )
        if full_path.split("/")[0] in api_prefixes:
            raise HTTPException(status_code=404, detail="Not found")
        index = _STATIC_DIR / "index.html"
        if index.exists():
            return FileResponse(index)
        raise HTTPException(status_code=404, detail="Frontend not built")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)