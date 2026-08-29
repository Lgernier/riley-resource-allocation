"""
Ollama-powered agent with ReAct-style thinking and tool-calling loops for RILEY.
"""

from __future__ import annotations

import json
import re
from typing import Any, Callable, Dict, List, Optional

import requests

from config import settings

RECOMMENDED_MODELS = [
    {"id": "llama3.3", "label": "Llama 3.3", "description": "Meta's latest general model"},
    {"id": "llama3.1", "label": "Llama 3.1", "description": "Strong reasoning & tool use"},
    {"id": "qwen2.5", "label": "Qwen 2.5", "description": "Excellent structured output"},
    {"id": "mistral", "label": "Mistral", "description": "Fast, capable 7B model"},
    {"id": "mixtral", "label": "Mixtral 8x7B", "description": "MoE — great for complex planning"},
    {"id": "gemma2", "label": "Gemma 2", "description": "Google's efficient model"},
    {"id": "gemma3n", "label": "Gemma 3n", "description": "Google's latest efficient model"},
    {"id": "deepseek-r1", "label": "DeepSeek R1", "description": "Reasoning / thinking model"},
    {"id": "phi3", "label": "Phi-3", "description": "Microsoft small but capable"},
    {"id": "llama3.2", "label": "Llama 3.2", "description": "Lightweight latest Meta"},
    {"id": "llama3:instruct", "label": "Llama 3 Instruct", "description": "Legacy default"},
]

TOOL_NAMES = [
    "list_teams",
    "list_projects",
    "list_employees",
    "get_utilization_report",
    "get_skills_gap",
    "suggest_allocations",
    "analyze_team",
    "simulate_move",
]

OLLAMA_BASE = settings.ollama_url.rsplit("/api/", 1)[0]
MAX_AGENT_ITERATIONS = 8

SYSTEM_PROMPT = """You are RILEY, an AI resource allocation assistant for a digital agency.
You help optimize team staffing, forecast gaps, simulate moves, and explain utilization.

You have access to tools that read live data from the People DB, projects, and teams.

WORKFLOW — think step by step:
1. Understand the user's goal (allocate, simulate, forecast, analyze).
2. Call tools to gather real data before making recommendations.
3. Synthesize a clear, actionable answer with specific names, hours, and teams.

When you need data, respond with ONLY valid JSON (no markdown fences, no extra text):
{"type":"tool_call","thought":"brief reasoning","tool":"TOOL_NAME","arguments":{...}}

When you have enough information, respond with ONLY valid JSON:
{"type":"final","thought":"brief reasoning","answer":"markdown-formatted response for the user"}

Available tools:
- list_teams: {} — team capacity and utilization summary
- list_projects: {"limit": 10} — projects with sold vs allocated hours
- list_employees: {"team": "optional", "pool_only": false, "limit": 20} — employee roster
- get_utilization_report: {} — org-wide utilization metrics
- get_skills_gap: {} — skills demand vs supply gaps
- suggest_allocations: {"project_id": "required"} — rule-based allocation moves for a project
- analyze_team: {"team_name": "required"} — deep dive on one team
- simulate_move: {"from_team": "...", "to_team": "...", "hours": 10} — preview impact of a move

Rules:
- Always use tool data; never invent employee names or numbers.
- Prefer 3–7 concrete moves when allocating.
- Mention confidence and risks when simulating.
- Keep answers concise but specific.
- NEVER use type "text". ONLY use "tool_call" or "final"."""


def _system_prompt_for_model(model: str) -> str:
    prompt = SYSTEM_PROMPT
    lower = model.lower()
    if "deepseek-r1" in lower or "deepseek-r1:" in lower:
        prompt += """

DEEPSEEK RULES (mandatory):
- Output exactly ONE JSON object per message. No markdown fences. No prose before or after JSON.
- Do not skip the "tool" field on tool_call responses.
- Example tool call: {"type":"tool_call","thought":"need teams","tool":"list_teams","arguments":{}}
- Example final: {"type":"final","thought":"done","answer":"Your summary here"}"""
    if "mistral" in lower:
        prompt += """

MISTRAL RULES: Use type "tool_call" or "final" only — never type "text"."""
    if "gemma" in lower:
        prompt += """

GEMMA RULES: Single JSON object only. Include "tool" and "arguments" on every tool_call."""
    return prompt


def _ollama_chat_url() -> str:
    if "/api/chat" in settings.ollama_url:
        return settings.ollama_url
    return f"{OLLAMA_BASE}/api/chat"


def _ollama_tags_url() -> str:
    return f"{OLLAMA_BASE}/api/tags"


def _model_timeout(model: str) -> int:
    lower = model.lower()
    if "14b" in lower or "70b" in lower:
        return max(settings.ollama_timeout, 180)
    if "deepseek-r1" in lower:
        return max(settings.ollama_timeout, 150)
    return settings.ollama_timeout


def check_ollama_connection() -> bool:
    try:
        resp = requests.get(_ollama_tags_url(), timeout=3)
        return resp.status_code == 200
    except requests.RequestException:
        return False


def get_installed_models() -> List[str]:
    try:
        resp = requests.get(_ollama_tags_url(), timeout=5)
        resp.raise_for_status()
        models = resp.json().get("models", [])
        return [m.get("name", "") for m in models if m.get("name")]
    except requests.RequestException:
        return []


def list_available_models() -> List[Dict[str, Any]]:
    installed = set(get_installed_models())
    result = []
    seen = set()

    for rec in RECOMMENDED_MODELS:
        mid = rec["id"]
        installed_match = any(
            m == mid or m.startswith(f"{mid}:") or m.split(":")[0] == mid
            for m in installed
        )
        result.append({**rec, "installed": installed_match, "available": installed_match})
        seen.add(mid)

    for name in sorted(installed):
        base = name.split(":")[0]
        if base not in seen and name not in seen:
            result.append({
                "id": name,
                "label": name,
                "description": "Installed locally",
                "installed": True,
                "available": True,
            })
            seen.add(name)

    return result


def _strip_reasoning_wrappers(text: str) -> str:
    close_think = "</" + "think" + ">"
    text = re.sub(r"(?is)<think\b[^>]*>.*?" + re.escape(close_think), "", text)
    text = re.sub(r"```json\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"```\s*", "", text)
    return text.strip()


def _iter_json_objects(text: str) -> List[Dict[str, Any]]:
    text = _strip_reasoning_wrappers(text)
    objects: List[Dict[str, Any]] = []
    i = 0
    while i < len(text):
        start = text.find("{", i)
        if start == -1:
            break
        depth = 0
        found = False
        for j in range(start, len(text)):
            ch = text[j]
            if ch == "{":
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0:
                    chunk = text[start : j + 1]
                    try:
                        objects.append(json.loads(chunk))
                    except json.JSONDecodeError:
                        pass
                    i = j + 1
                    found = True
                    break
        if not found:
            break
    return objects


def _infer_tool_name(text: str) -> Optional[str]:
    lower = text.lower()
    for name in TOOL_NAMES:
        if name in lower:
            return name
    return None


def _normalize_parsed(parsed: Dict[str, Any], raw: str) -> Dict[str, Any]:
    msg_type = (parsed.get("type") or "").lower()
    combined = f"{parsed.get('thought', '')} {parsed.get('content', '')} {raw}".lower()

    if msg_type == "text":
        inferred = _infer_tool_name(combined)
        if inferred:
            return {
                "type": "tool_call",
                "thought": parsed.get("content") or parsed.get("thought", ""),
                "tool": inferred,
                "arguments": parsed.get("arguments") if isinstance(parsed.get("arguments"), dict) else {},
            }
        return {
            "type": "final",
            "thought": "Converted from text response",
            "answer": parsed.get("content") or raw,
        }

    if msg_type in ("tool_response", "tool_result"):
        inferred = _infer_tool_name(combined) or "list_teams"
        return {
            "type": "tool_call",
            "thought": parsed.get("thought") or "Tool response normalized",
            "tool": inferred,
            "arguments": parsed.get("arguments") if isinstance(parsed.get("arguments"), dict) else {},
        }

    if msg_type == "tool_call":
        tool = parsed.get("tool")
        if not tool or tool not in TOOL_NAMES:
            inferred = _infer_tool_name(combined)
            if inferred:
                parsed = {**parsed, "tool": inferred}
            elif not tool:
                parsed = {**parsed, "tool": "list_teams"}
        args = parsed.get("arguments")
        if not isinstance(args, dict):
            parsed["arguments"] = {}
        return parsed

    if msg_type == "final":
        if not parsed.get("answer"):
            answer = parsed.get("thought") or _strip_reasoning_wrappers(raw)
            # If raw has prose after JSON, use it
            if len(answer) < 40 and len(raw) > len(answer) + 20:
                answer = _strip_reasoning_wrappers(raw)
            parsed["answer"] = answer
        return parsed

    if parsed.get("tool") in TOOL_NAMES:
        return {**parsed, "type": "tool_call", "arguments": parsed.get("arguments") or {}}

    if parsed.get("answer"):
        return {**parsed, "type": "final"}

    return parsed


def _extract_json(text: str) -> Optional[Dict[str, Any]]:
    candidates = _iter_json_objects(text)
    if not candidates:
        return None

    normalized = [_normalize_parsed(c, text) for c in candidates]

    for c in normalized:
        if c.get("type") == "tool_call" and c.get("tool") in TOOL_NAMES:
            return c
    for c in normalized:
        if c.get("type") == "tool_call":
            return c
    for c in normalized:
        if c.get("type") == "final" and c.get("answer"):
            return c
    for c in normalized:
        if c.get("type") == "final":
            return c
    return normalized[0] if normalized else None


def _call_ollama(model: str, messages: List[Dict[str, str]], temperature: float = 0.2) -> str:
    payload: Dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": False,
        "options": {"temperature": temperature},
    }
    if "deepseek-r1" in model.lower():
        payload["think"] = False

    resp = requests.post(
        _ollama_chat_url(),
        json=payload,
        timeout=_model_timeout(model),
    )
    resp.raise_for_status()
    data = resp.json()
    msg = data.get("message") or {}
    content = (msg.get("content") or "").strip()
    if content:
        return content
    return ""


def build_tool_registry(
    employees_db: Dict,
    projects_db: Dict,
    teams_db: Dict,
    suggest_fn: Callable,
    analyze_team_fn: Callable,
    utilization_fn: Callable,
    skills_gap_fn: Callable,
) -> Dict[str, Callable[[Dict], Any]]:
    def list_teams(_args: Dict) -> Dict:
        teams = []
        for name, team in teams_db.items():
            members = [employees_db[eid] for eid in team.get("members", []) if eid in employees_db]
            cap = sum(e.get("capacity_hours", 40) for e in members) or team.get("capacity", 0)
            alloc = sum(e.get("allocated_hours", 0) for e in members) or team.get("allocated", 0)
            teams.append({
                "team": name,
                "members": len(members),
                "capacity_hours": cap,
                "allocated_hours": alloc,
                "utilization": round(alloc / cap, 3) if cap else 0,
            })
        return {"teams": teams, "count": len(teams)}

    def list_projects(args: Dict) -> Dict:
        limit = int(args.get("limit", 10))
        projects = []
        for pid, p in list(projects_db.items())[:limit]:
            sold = p.get("total_sold_hours", 0) or 0
            alloc = p.get("total_allocated_hours", 0) or 0
            projects.append({
                "id": pid,
                "name": p.get("name"),
                "client": p.get("client"),
                "teams": p.get("teams", []),
                "sold_hours": sold,
                "allocated_hours": alloc,
                "gap_hours": max(sold - alloc, 0),
                "status": p.get("status"),
            })
        return {"projects": projects, "count": len(projects_db)}

    def list_employees(args: Dict) -> Dict:
        limit = int(args.get("limit", 20))
        team_filter = args.get("team")
        pool_only = bool(args.get("pool_only", False))
        rows = []
        for emp in employees_db.values():
            team = emp.get("team") or "Pool"
            if pool_only and team not in ("Pool", "", None):
                continue
            if team_filter and team != team_filter:
                continue
            skills = [s.get("name", "") for s in emp.get("skills", [])]
            if emp.get("skill_tags") and not skills:
                skills = [t.strip() for t in str(emp.get("skill_tags", "")).split(";") if t.strip()]
            rows.append({
                "id": emp.get("id") or emp.get("employee_id"),
                "name": emp.get("name") or emp.get("employee_name"),
                "role": emp.get("role"),
                "team": team,
                "skills": skills[:8],
                "capacity_hours": emp.get("capacity_hours", 40),
                "allocated_hours": emp.get("allocated_hours", 0),
                "available_hours": max(
                    emp.get("capacity_hours", 40) - emp.get("allocated_hours", 0), 0
                ),
            })
            if len(rows) >= limit:
                break
        return {"employees": rows, "shown": len(rows), "total": len(employees_db)}

    def suggest_allocations(args: Dict) -> Dict:
        project_id = args.get("project_id")
        if not project_id:
            if projects_db:
                project_id = next(iter(projects_db.keys()))
            else:
                return {"error": "project_id is required and no projects exist"}
        try:
            return suggest_fn(project_id)
        except Exception as exc:
            return {"error": str(exc)}

    def analyze_team(args: Dict) -> Dict:
        team_name = args.get("team_name")
        if not team_name:
            return {"error": "team_name is required"}
        try:
            return analyze_team_fn(team_name)
        except Exception as exc:
            return {"error": str(exc)}

    def simulate_move(args: Dict) -> Dict:
        from_team = args.get("from_team", "")
        to_team = args.get("to_team", "")
        hours = float(args.get("hours", 10))

        def team_stats(name: str) -> Dict:
            members = [
                employees_db[eid]
                for eid in teams_db.get(name, {}).get("members", [])
                if eid in employees_db
            ]
            cap = sum(e.get("capacity_hours", 40) for e in members)
            alloc = sum(e.get("allocated_hours", 0) for e in members)
            return {
                "team": name,
                "capacity": cap,
                "allocated": alloc,
                "utilization_before": round(alloc / cap, 3) if cap else 0,
            }

        before_from = team_stats(from_team)
        before_to = team_stats(to_team)
        after_from_alloc = max(before_from["allocated"] - hours, 0)
        after_to_alloc = before_to["allocated"] + hours
        return {
            "scenario": f"Move {hours}h from {from_team} to {to_team}",
            "before": [before_from, before_to],
            "after": [
                {
                    **before_from,
                    "allocated": after_from_alloc,
                    "utilization_after": round(after_from_alloc / before_from["capacity"], 3)
                    if before_from["capacity"]
                    else 0,
                },
                {
                    **before_to,
                    "allocated": after_to_alloc,
                    "utilization_after": round(after_to_alloc / before_to["capacity"], 3)
                    if before_to["capacity"]
                    else 0,
                },
            ],
            "recommendation": "Proceed"
            if hours <= before_from["allocated"]
            else "Insufficient hours on source team",
        }

    return {
        "list_teams": list_teams,
        "list_projects": list_projects,
        "list_employees": list_employees,
        "get_utilization_report": lambda _a: utilization_fn(),
        "get_skills_gap": lambda _a: skills_gap_fn(),
        "suggest_allocations": suggest_allocations,
        "analyze_team": analyze_team,
        "simulate_move": simulate_move,
    }


def run_agent_loop(
    user_message: str,
    model: str,
    tool_registry: Dict[str, Callable[[Dict], Any]],
    mode: str = "suggest",
    history: Optional[List[Dict[str, str]]] = None,
    context: Optional[Dict[str, Any]] = None,
    chat_fn: Optional[Callable[[str, List[Dict[str, str]]], str]] = None,
    provider: str = "ollama",
) -> Dict[str, Any]:
    steps: List[Dict[str, Any]] = []
    context_note = f"\nContext: {json.dumps(context)}" if context else ""
    mode_note = (
        f"\nAllocation mode: {mode} "
        "(suggest=advisory only, simulate=preview, commit=apply when user confirms)."
    )

    messages: List[Dict[str, str]] = [
        {"role": "system", "content": _system_prompt_for_model(model) + mode_note},
    ]
    if history:
        for h in history[-6:]:
            role = h.get("role", "user")
            if role in ("user", "assistant"):
                messages.append({"role": role, "content": h.get("content", "")})

    messages.append({"role": "user", "content": user_message + context_note})

    final_answer: Optional[str] = None
    used_fallback = False
    parse_retries = 0
    call_chat = chat_fn or (lambda m, msgs: _call_ollama(m, msgs))

    for iteration in range(MAX_AGENT_ITERATIONS):
        try:
            raw = call_chat(model, messages)
        except Exception as exc:
            return {
                "answer": f"AI provider unavailable ({exc}). Use Demo mode or add an API key in Integrations.",
                "steps": steps,
                "model": model,
                "provider": provider,
                "iterations": iteration,
                "ollama_connected": False,
                "used_fallback": True,
            }

        if not raw:
            parse_retries += 1
            messages.append({
                "role": "user",
                "content": "Empty response. Reply with ONE JSON object only (tool_call or final).",
            })
            if parse_retries >= 2:
                used_fallback = True
                final_answer = "Model returned empty responses. Try another model or provider."
                break
            continue

        parsed = _extract_json(raw)
        if not parsed:
            backtick_tool = re.search(r"`(" + "|".join(TOOL_NAMES) + r")`", raw)
            if backtick_tool:
                parsed = {
                    "type": "tool_call",
                    "thought": "Inferred from backtick tool reference",
                    "tool": backtick_tool.group(1),
                    "arguments": {},
                }
            else:
                parse_retries += 1
                steps.append({"type": "parse_error", "raw": raw[:400]})
                messages.append({"role": "assistant", "content": raw})
                messages.append({
                    "role": "user",
                    "content": (
                        "Invalid format. Respond with ONLY one JSON object, no markdown:\n"
                        '{"type":"tool_call","thought":"...","tool":"list_teams","arguments":{}}\n'
                        "or\n"
                        '{"type":"final","thought":"...","answer":"..."}'
                    ),
                })
                if parse_retries >= 3:
                    final_answer = _strip_reasoning_wrappers(raw) or raw
                    steps.append({"type": "final", "thought": "Unparsed — using raw text"})
                    break
                continue

        parse_retries = 0
        thought = parsed.get("thought", "")
        msg_type = (parsed.get("type") or "").lower()

        if msg_type == "final":
            answer = parsed.get("answer", "").strip()
            tools_used = len([s for s in steps if s.get("type") == "tool_result"])
            wants_tools = any(
                kw in user_message.lower()
                for kw in ("call ", "use list_", "use get_", "use analyze", "use suggest", "tool")
            )
            placeholder_answer = answer.lower() in (
                "markdown-formatted response for the user",
                "your summary here",
                "",
            ) or len(answer) < 15

            if (wants_tools and tools_used == 0 and iteration < 4) or placeholder_answer:
                messages.append({"role": "assistant", "content": raw})
                messages.append({
                    "role": "user",
                    "content": (
                        "You must call a tool FIRST before answering. "
                        'Reply with: {"type":"tool_call","thought":"...","tool":"list_teams","arguments":{}}'
                    ),
                })
                continue

            if answer and len(answer) > 10 and not placeholder_answer:
                final_answer = answer
                steps.append({"type": "thinking", "thought": thought})
                steps.append({"type": "final", "thought": thought})
                break
            messages.append({"role": "assistant", "content": raw})
            messages.append({
                "role": "user",
                "content": (
                    "Final response missing 'answer' field. Either call a tool first "
                    "or provide: {\"type\":\"final\",\"thought\":\"...\",\"answer\":\"...\"}"
                ),
            })
            continue

        if msg_type == "tool_call":
            tool_name = parsed.get("tool", "")
            arguments = parsed.get("arguments") or {}
            steps.append({
                "type": "thinking",
                "thought": thought,
                "tool": tool_name,
                "arguments": arguments,
            })

            if tool_name not in tool_registry:
                tool_result = {"error": f"Unknown tool: {tool_name}"}
            else:
                try:
                    tool_result = tool_registry[tool_name](arguments)
                except Exception as exc:
                    tool_result = {"error": str(exc)}

            steps.append({"type": "tool_result", "tool": tool_name, "result": tool_result})
            messages.append({"role": "assistant", "content": json.dumps(parsed)})
            messages.append({
                "role": "user",
                "content": (
                    f"Tool `{tool_name}` returned:\n"
                    f"{json.dumps(tool_result, default=str)[:4000]}\n\n"
                    "Continue with another tool_call JSON or final JSON with answer."
                ),
            })
            continue

        final_answer = parsed.get("answer") or raw
        steps.append({"type": "final", "thought": thought or "Parsed response"})
        break

    if final_answer is None:
        used_fallback = True
        final_answer = (
            "I reached the maximum reasoning steps. "
            "Try a more specific question or switch to a larger model."
        )

    tool_steps = [s for s in steps if s.get("type") in ("thinking", "tool_result")]
    return {
        "answer": final_answer,
        "steps": steps,
        "model": model,
        "provider": provider,
        "iterations": len(tool_steps),
        "ollama_connected": provider == "ollama",
        "used_fallback": used_fallback,
    }
