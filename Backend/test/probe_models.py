import sys
sys.path.insert(0, r"c:\Users\ID138\repos\RILEY_COMPLETE_SYSTEM\RILEY_SYSTEM_UPDATED\RILEY_SYSTEM\Backend")
from ollama_agent import _call_ollama, _extract_json

for model in ["deepseek-r1:7b", "deepseek-r1:14b", "mistral:latest", "gemma3n:latest"]:
    print("===", model, "===")
    try:
        raw = _call_ollama(
            model,
            [
                {"role": "system", "content": "Respond ONLY with JSON. No markdown fences."},
                {
                    "role": "user",
                    "content": (
                        'Output exactly: {"type":"tool_call","thought":"test",'
                        '"tool":"list_teams","arguments":{}}'
                    ),
                },
            ],
            temperature=0,
        )
        print("RAW:", repr(raw[:600]))
        p = _extract_json(raw)
        print("PARSED:", p)
        print("OK:", p and p.get("type") == "tool_call" and p.get("tool") == "list_teams")
    except Exception as e:
        print("ERROR:", e)
    print()
