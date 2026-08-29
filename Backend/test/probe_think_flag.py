import requests

for think in [True, False, None]:
    payload = {
        "model": "deepseek-r1:7b",
        "messages": [{"role": "user", "content": "Reply with only: OK"}],
        "stream": False,
        "options": {"temperature": 0, "num_predict": 20},
    }
    if think is not None:
        payload["think"] = think
    r = requests.post("http://127.0.0.1:11434/api/chat", json=payload, timeout=60)
    msg = r.json().get("message", {})
    print("think=", think, "| content=", repr(msg.get("content", "")[:50]), "| thinking len=", len(msg.get("thinking") or ""))
