import requests

r = requests.post(
    "http://127.0.0.1:11434/api/chat",
    json={
        "model": "deepseek-r1:7b",
        "messages": [
            {
                "role": "user",
                "content": 'Output only: {"type":"tool_call","thought":"t","tool":"list_teams","arguments":{}}',
            }
        ],
        "stream": False,
        "options": {"temperature": 0},
    },
    timeout=120,
)
d = r.json()
msg = d.get("message", {})
print("message keys:", list(msg.keys()))
print("content:", repr(msg.get("content", "")[:400]))
if msg.get("thinking"):
    print("thinking:", repr(msg.get("thinking", "")[:400]))
