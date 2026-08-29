import sys
sys.path.insert(0, r"c:\Users\ID138\repos\RILEY_COMPLETE_SYSTEM\RILEY_SYSTEM_UPDATED\RILEY_SYSTEM\Backend")
from ollama_agent import _call_ollama, _extract_json, SYSTEM_PROMPT

for model in ["deepseek-r1:7b", "deepseek-r1:14b"]:
    print("===", model, "agent prompt ===")
    try:
        raw = _call_ollama(
            model,
            [
                {"role": "system", "content": SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": "Call list_teams tool first. Use tool_call JSON only.",
                },
            ],
            temperature=0.2,
        )
        print("RAW len:", len(raw))
        print("RAW:", repr(raw[:800]))
        p = _extract_json(raw)
        print("PARSED:", p)
    except Exception as e:
        print("ERROR:", e)
    print()
