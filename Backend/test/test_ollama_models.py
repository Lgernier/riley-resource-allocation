"""
Comprehensive Ollama model + tool-calling tests for RILEY.
Run: python test/test_ollama_models.py
"""

import json
import sys
import time
from pathlib import Path

import requests

BASE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE))

from ollama_agent import (  # noqa: E402
    _call_ollama,
    _extract_json,
    check_ollama_connection,
    get_installed_models,
    run_agent_loop,
    build_tool_registry,
)

API = "http://127.0.0.1:8000"
OLLAMA = "http://127.0.0.1:11434"

CHAT_MODELS = [
    m for m in get_installed_models()
    if "embed" not in m.lower()
]

TOOL_TESTS = [
    ("list_teams", {}),
    ("list_projects", {"limit": 3}),
    ("list_employees", {"limit": 5}),
    ("get_utilization_report", {}),
    ("get_skills_gap", {}),
    ("analyze_team", {"team_name": "SEM"}),
    ("simulate_move", {"from_team": "SEM", "to_team": "SEO", "hours": 10}),
]

AGENT_PROMPTS = [
    ("tool_list_teams", "Call list_teams and summarize utilization in one sentence."),
    ("tool_chain", "Use list_projects then analyze_team for SEM. Brief summary only."),
    ("final_answer", "What is total employee count? Use list_employees with limit 1 to confirm data exists."),
]


def get_registry():
    from main import (  # noqa: E402
        employees_db,
        projects_db,
        teams_db,
        suggest_project_allocations,
        _analyze_team_dict,
        _utilization_dict,
        _skills_gap_dict,
    )
    return build_tool_registry(
        employees_db,
        projects_db,
        teams_db,
        suggest_project_allocations,
        _analyze_team_dict,
        _utilization_dict,
        _skills_gap_dict,
    )


def test_json_parse(model: str) -> dict:
    """Ask model for a tool_call JSON and test parser."""
    prompt = (
        'Respond with ONLY this JSON, no other text:\n'
        '{"type":"tool_call","thought":"testing","tool":"list_teams","arguments":{}}'
    )
    try:
        raw = _call_ollama(model, [
            {"role": "system", "content": "Output only valid JSON. No markdown."},
            {"role": "user", "content": prompt},
        ])
        parsed = _extract_json(raw)
        return {
            "ok": parsed is not None and parsed.get("type") == "tool_call",
            "raw_len": len(raw),
            "raw_preview": raw[:300],
            "parsed_type": (parsed or {}).get("type"),
            "parsed_tool": (parsed or {}).get("tool"),
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def test_agent_via_api(model: str, prompt: str) -> dict:
    try:
        requests.put(f"{API}/ai/model", json={"model": model}, timeout=10)
        t0 = time.time()
        r = requests.post(
            f"{API}/ai/chat",
            json={"message": prompt, "mode": "suggest"},
            timeout=300,
        )
        elapsed = round(time.time() - t0, 1)
        if r.status_code != 200:
            return {"ok": False, "error": r.text[:200]}
        data = r.json()
        steps = data.get("steps", [])
        tool_results = [s for s in steps if s.get("type") == "tool_result"]
        tool_calls = [s for s in steps if s.get("tool")]
        return {
            "ok": bool(data.get("answer")) and len(tool_results) > 0,
            "elapsed": elapsed,
            "steps": len(steps),
            "tool_calls": len(tool_calls),
            "tool_errors": sum(
                1 for s in tool_results
                if isinstance(s.get("result"), dict) and s["result"].get("error")
            ),
            "answer_len": len(data.get("answer", "")),
            "used_fallback": data.get("used_fallback"),
            "preview": (data.get("answer") or "")[:120],
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc)}


def test_tools_direct() -> dict:
    results = {}
    registry = get_registry()
    for name, args in TOOL_TESTS:
        try:
            if name in ("list_teams", "list_projects", "list_employees", "get_utilization_report", "get_skills_gap", "analyze_team"):
                if name == "list_teams":
                    r = requests.get(f"{API}/teams", timeout=30).json()
                    results[name] = {"ok": isinstance(r, list) and len(r) > 0, "count": len(r)}
                elif name == "list_projects":
                    r = requests.get(f"{API}/projects", timeout=30).json()
                    results[name] = {"ok": isinstance(r, list) and len(r) > 0, "count": len(r)}
                elif name == "list_employees":
                    r = requests.get(f"{API}/employees", timeout=30).json()
                    results[name] = {"ok": isinstance(r, list) and len(r) > 0, "count": len(r)}
                elif name == "get_utilization_report":
                    r = requests.get(f"{API}/reports/utilization", timeout=30).json()
                    results[name] = {"ok": "overall" in r}
                elif name == "get_skills_gap":
                    r = requests.get(f"{API}/reports/skills-gap", timeout=30).json()
                    results[name] = {"ok": "skills_analysis" in r}
                elif name == "analyze_team":
                    r = requests.post(f"{API}/teams/{args['team_name']}/analyze", timeout=30).json()
                    results[name] = {"ok": "team_name" in r, "status": r.get("status")}
            else:
                r = registry[name](args)
                results[name] = {"ok": "error" not in r, "keys": list(r.keys())[:5]}
        except Exception as exc:
            results[name] = {"ok": False, "error": str(exc)}

    projects = requests.get(f"{API}/projects", timeout=10).json()
    pid = projects[0]["id"] if projects else None
    if pid:
        try:
            r = requests.post(f"{API}/allocate/suggest/{pid}", timeout=30).json()
            moves = len(r.get("suggested_moves", []))
            results["suggest_allocations"] = {"ok": moves > 0, "moves": moves}
        except Exception as exc:
            results["suggest_allocations"] = {"ok": False, "error": str(exc)}
    return results


def main():
    print("=" * 60)
    print("RILEY Ollama Model + Tool Test Suite")
    print("=" * 60)

    if not check_ollama_connection():
        print("FAIL: Ollama not connected")
        sys.exit(1)

    health = requests.get(f"{API}/health", timeout=10).json()
    print(f"Backend: {health.get('employees')} employees, {health.get('projects')} projects")

    print("\n--- Direct tool registry tests ---")
    tool_results = test_tools_direct()
    for name, r in tool_results.items():
        status = "PASS" if r.get("ok") else "FAIL"
        print(f"  [{status}] {name}: {r}")

    print(f"\n--- Chat models ({len(CHAT_MODELS)}) ---")
    summary = {}
    for model in CHAT_MODELS:
        print(f"\n>> Model: {model}")
        parse_test = test_json_parse(model)
        print(f"   JSON parse: {'PASS' if parse_test.get('ok') else 'FAIL'}")
        if not parse_test.get("ok"):
            print(f"   Raw: {parse_test.get('raw_preview', parse_test.get('error', ''))[:200]}")

        model_results = {"json_parse": parse_test.get("ok")}
        for label, prompt in AGENT_PROMPTS:
            r = test_agent_via_api(model, prompt)
            model_results[label] = r.get("ok")
            status = "PASS" if r.get("ok") else "FAIL"
            extra = f"{r.get('elapsed')}s, {r.get('tool_calls',0)} tools" if r.get("ok") else r.get("error", r)
            print(f"   [{status}] {label}: {extra}")
        summary[model] = model_results

    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    for model, res in summary.items():
        passed = sum(1 for k, v in res.items() if v is True)
        total = len(res)
        print(f"  {model}: {passed}/{total} passed")
    with open(BASE / "test" / "ollama_test_results.json", "w") as f:
        json.dump({"tools": tool_results, "models": summary}, f, indent=2)
    print("\nResults saved to test/ollama_test_results.json")


if __name__ == "__main__":
    main()
