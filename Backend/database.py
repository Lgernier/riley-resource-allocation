"""
SQLite persistence for RILEY portfolio deploys.
Keeps the in-memory dict API; syncs to disk so local/paid disks survive restarts.
On Render free (ephemeral disk), pair with seed_on_startup.
"""

from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from config import settings

DEFAULT_TEAMS = {
    "SEO": {"name": "SEO", "members": [], "capacity": 0, "allocated": 0},
    "SEM": {"name": "SEM", "members": [], "capacity": 0, "allocated": 0},
    "Paid Social": {"name": "Paid Social", "members": [], "capacity": 0, "allocated": 0},
    "Data/Analysis": {"name": "Data/Analysis", "members": [], "capacity": 0, "allocated": 0},
    "Engineering": {"name": "Engineering", "members": [], "capacity": 0, "allocated": 0},
    "Design": {"name": "Design", "members": [], "capacity": 0, "allocated": 0},
    "Pool": {"name": "Pool", "members": [], "capacity": 0, "allocated": 0},
}


def _db_path() -> Path:
    path = Path(settings.database_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(_db_path()), check_same_thread=False)
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


def init_db() -> None:
    conn = _connect()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS kv_store (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_usage (
                period TEXT NOT NULL,
                scope TEXT NOT NULL,
                call_count INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (period, scope)
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def current_month_period() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).strftime("%Y-%m")


def get_ai_usage(period: Optional[str] = None, scope: str = "global") -> int:
    init_db()
    period = period or current_month_period()
    conn = _connect()
    try:
        row = conn.execute(
            "SELECT call_count FROM ai_usage WHERE period = ? AND scope = ?",
            (period, scope),
        ).fetchone()
        return int(row[0]) if row else 0
    finally:
        conn.close()


def increment_ai_usage(scope: str = "global", amount: int = 1) -> int:
    """Atomically increment monthly AI call counter. Returns new count."""
    init_db()
    period = current_month_period()
    conn = _connect()
    try:
        conn.execute(
            """
            INSERT INTO ai_usage (period, scope, call_count) VALUES (?, ?, ?)
            ON CONFLICT(period, scope) DO UPDATE SET call_count = call_count + ?
            """,
            (period, scope, amount, amount),
        )
        conn.commit()
        row = conn.execute(
            "SELECT call_count FROM ai_usage WHERE period = ? AND scope = ?",
            (period, scope),
        ).fetchone()
        return int(row[0]) if row else amount
    finally:
        conn.close()


def ai_usage_snapshot(
    ip: Optional[str] = None,
    session_id: Optional[str] = None,
) -> Dict[str, Any]:
    period = current_month_period()
    global_used = get_ai_usage(period, "global")
    global_limit = settings.ai_monthly_call_limit
    ip_used = get_ai_usage(period, f"ip:{ip}") if ip else 0
    ip_limit = settings.ai_monthly_call_limit_per_ip
    session_used = get_ai_usage(period, f"session:{session_id}") if session_id else 0
    session_limit = settings.ai_monthly_call_limit_per_session
    return {
        "period": period,
        "global_used": global_used,
        "global_limit": global_limit,
        "global_remaining": max(global_limit - global_used, 0) if global_limit > 0 else None,
        "ip_used": ip_used,
        "ip_limit": ip_limit,
        "ip_remaining": max(ip_limit - ip_used, 0) if ip_limit > 0 else None,
        "session_used": session_used,
        "session_limit": session_limit,
        "session_remaining": max(session_limit - session_used, 0) if session_limit > 0 else None,
    }


def _set(key: str, value: Any) -> None:
    conn = _connect()
    try:
        conn.execute(
            "INSERT OR REPLACE INTO kv_store (key, value) VALUES (?, ?)",
            (key, json.dumps(value)),
        )
        conn.commit()
    finally:
        conn.close()


def _get(key: str, default: Any = None) -> Any:
    conn = _connect()
    try:
        row = conn.execute("SELECT value FROM kv_store WHERE key = ?", (key,)).fetchone()
        if not row:
            return default
        return json.loads(row[0])
    finally:
        conn.close()


def load_state() -> Tuple[Dict, Dict, Dict, Dict, List, Dict]:
    init_db()
    employees = _get("employees", {}) or {}
    projects = _get("projects", {}) or {}
    tasks = _get("tasks", {}) or {}
    clients = _get("clients", {}) or {}
    allocations = _get("allocations", []) or []
    teams = _get("teams", None)
    if not teams:
        teams = {k: dict(v) for k, v in DEFAULT_TEAMS.items()}
    return employees, projects, tasks, clients, allocations, teams


def save_state(
    employees: Dict,
    projects: Dict,
    tasks: Dict,
    clients: Dict,
    allocations: List,
    teams: Dict,
) -> None:
    init_db()
    _set("employees", employees)
    _set("projects", projects)
    _set("tasks", tasks)
    _set("clients", clients)
    _set("allocations", allocations[-200:])
    _set("teams", teams)


def rebuild_teams_from_employees(employees: Dict, teams: Dict) -> Dict:
    for name, team in teams.items():
        team["members"] = []
        team["capacity"] = 0
        team["allocated"] = 0
    for emp_id, emp in employees.items():
        team_name = emp.get("team") or emp.get("current_team") or "Pool"
        if team_name not in teams:
            teams[team_name] = {"name": team_name, "members": [], "capacity": 0, "allocated": 0}
        teams[team_name]["members"].append(emp_id)
        teams[team_name]["capacity"] += emp.get("capacity_hours", 40) or 40
        teams[team_name]["allocated"] += emp.get("allocated_hours", 0) or 0
    return teams
