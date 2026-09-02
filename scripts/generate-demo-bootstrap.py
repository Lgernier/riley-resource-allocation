"""Generate Frontend/src/data/demoBootstrap.json from Backend seed CSVs."""
from __future__ import annotations

import csv
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EMP_CSV = ROOT / "Backend" / "data" / "seed_employees.csv"
PROJ_CSV = ROOT / "Backend" / "data" / "seed_projects.csv"
OUT = ROOT / "Frontend" / "src" / "data" / "demoBootstrap.json"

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
    role_lower = (role or "").lower()
    for key, team in ROLE_TEAM_MAP.items():
        if key in role_lower:
            return team
    return "Pool"


def load_employees() -> dict:
    employees = {}
    with EMP_CSV.open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            emp_id = row.get("employee_id") or f"E{len(employees)+1:03d}"
            team = row.get("team") or infer_team_from_role(row.get("role", ""))
            skill_tags = row.get("skill_tags") or ""
            skills = [
                {"name": s.strip(), "level": "Mid"}
                for s in skill_tags.replace(";", ",").split(",")
                if s.strip()
            ]
            employees[emp_id] = {
                "id": emp_id,
                "employee_id": emp_id,
                "name": row.get("employee_name") or row.get("name"),
                "employee_name": row.get("employee_name") or row.get("name"),
                "role": row.get("role", "Specialist"),
                "skills": skills,
                "skill_tags": skill_tags,
                "capacity_hours": int(row.get("capacity_hours_per_week") or 40),
                "capacity_hours_per_week": int(row.get("capacity_hours_per_week") or 40),
                "allocated_hours": int(row.get("allocated_hours") or 0),
                "team": team,
                "current_team": team,
                "team_name": team,
                "email": row.get("email"),
                "projects": [],
            }
    return employees


def load_projects() -> dict:
    projects = {}
    with PROJ_CSV.open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            pid = str(row.get("project_id") or row.get("id"))
            if pid not in projects:
                projects[pid] = {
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
            team = infer_team_from_role(row.get("role_required", ""))
            if team not in projects[pid]["teams"] and team != "Pool":
                projects[pid]["teams"].append(team)
            projects[pid]["total_sold_hours"] += int(float(row.get("hours_sold") or 0))
    return projects


def build_teams(employees: dict) -> list:
    by_team = defaultdict(list)
    for emp in employees.values():
        team = emp.get("team") or emp.get("current_team") or "Pool"
        if team != "Pool":
            by_team[team].append(emp)

    teams = []
    for name, members in sorted(by_team.items()):
        total_capacity = sum(m.get("capacity_hours", 40) for m in members)
        total_allocated = sum(m.get("allocated_hours", 0) for m in members)
        teams.append({
            "name": name,
            "members": [m.get("id") or m.get("employee_id") for m in members],
            "member_count": len(members),
            "total_capacity": total_capacity,
            "total_allocated": total_allocated,
            "utilization": total_allocated / total_capacity if total_capacity else 0,
        })
    return teams


def build_utilization(employees: dict) -> dict:
    by_team = {}
    total_capacity = 0
    total_allocated = 0
    grouped = defaultdict(list)
    for emp in employees.values():
        team = emp.get("team") or emp.get("current_team") or "Pool"
        if team != "Pool":
            grouped[team].append(emp)

    for team_name, members in grouped.items():
        team_capacity = sum(m.get("capacity_hours", 40) for m in members)
        team_allocated = sum(m.get("allocated_hours", 0) for m in members)
        by_team[team_name] = {
            "capacity": team_capacity,
            "allocated": team_allocated,
            "utilization": team_allocated / team_capacity if team_capacity else 0,
            "member_count": len(members),
        }
        total_capacity += team_capacity
        total_allocated += team_allocated

    return {
        "overall": {
            "total_capacity": total_capacity,
            "total_allocated": total_allocated,
            "utilization": total_allocated / total_capacity if total_capacity else 0,
        },
        "by_team": by_team,
    }


def main() -> None:
    employees = load_employees()
    projects = load_projects()
    payload = {
        "employees": list(employees.values()),
        "projects": list(projects.values()),
        "teams": build_teams(employees),
        "utilization": build_utilization(employees),
        "tasks": [],
        "allocations_history": [],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
