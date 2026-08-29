import csv, json, requests
from pathlib import Path

# ---- Config ----
MODEL = "llama3:instruct"
OLLAMA_URL = "http://localhost:11434/api/chat"
TARGET_UTILIZATION = 0.85
WEEK_START = "2025-11-03"

def read_csv(path):
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

sold = read_csv(DATA_DIR / "sold_hours_template.csv")
alloc = read_csv(DATA_DIR / "actual_allocations_template.csv")
people = read_csv(DATA_DIR / "people_skills_template.csv")

# Build people + allocations
people_map = {}
for p in people:
    pid = p["employee_id"]
    people_map[pid] = {
        "id": pid,
        "name": p["employee_name"],
        "role": p["role"],
        "skills": [s.strip() for s in p["skill_tags"].split(",") if s.strip()],
        "capacity": float(p["capacity_hours_per_week"]),
        "allocated": []
    }

for a in alloc:
    pid = a["employee_id"]
    if pid in people_map:
        people_map[pid]["allocated"].append({
            "projectId": a["project_id"] or None,
            "projectName": a["project_name"],
            "hours": float(a["allocated_hours"] or 0)
        })

people_list = list(people_map.values())

# Build projects + needs
from collections import defaultdict
proj = defaultdict(lambda: {"id": None, "name": None, "needs": []})
for s in sold:
    pid = s["project_id"]
    proj[pid]["id"] = pid
    proj[pid]["name"] = s["project_name"]
    proj[pid]["client"] = s["client"]
    proj[pid]["needs"].append({
        "role": s["role_required"],
        "skillTags": [t.strip() for t in s["skill_tags"].split(",") if t.strip()],
        "hours": float(s["hours_sold"])
    })
projects_list = list(proj.values())

payload = {
    "week_start": WEEK_START,
    "target_utilization": TARGET_UTILIZATION,
    "people": people_list,
    "projects": projects_list
}

system_prompt = (
    "You are a resource allocation analyst. "
    "Given people (capacity, current allocations, role, skills), project needs (role, skill tags, sold hours), "
    "and a target utilization %, propose 3–7 hour-level moves (4–10h each) that (a) reduce overbooked staff (>105% utilization) "
    "and (b) fill positive sold demand that matches role/skills. "
    "Hard constraints: do not change roles; only move hours when skill overlap ≥1 major tag; avoid exceeding target by more than +5%. "
    "Output strict JSON with keys: {summary:{overbooked[], underutilized[], expected_variance_delta}, moves[], notes[]}. No prose."
)

messages = [
    {"role": "system", "content": system_prompt},
    {"role": "user", "content": json.dumps(payload)}
]

print(">> Calling Ollama at", OLLAMA_URL, "with model", MODEL)
try:
    resp = requests.post(OLLAMA_URL, json={
        "model": MODEL,
        "messages": messages,
        "options": {"temperature": 0},
        "stream": False
    }, timeout=12000)
    resp.raise_for_status()
    data = resp.json()
    text = (data.get("message", {}) or {}).get("content", "").strip()

    # Try to extract JSON block
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end != -1 and end > start:
        print("=== PARSED JSON ===")
        print(json.dumps(json.loads(text[start:end+1]), indent=2))
    else:
        print("=== RAW MODEL OUTPUT (no JSON found) ===")
        print(text)
except Exception as e:
    print("ERROR calling Ollama:", e)
    print("Tip: Ensure Ollama is running and the model is pulled: `ollama pull llama3:instruct`")
