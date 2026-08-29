"""
Multi-provider LLM chat for RILEY portfolio deploys.
Supports: demo (no LLM), ollama, openai, groq, anthropic.
BYOK keys are passed per-request and never persisted.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

import requests

from config import settings

PROVIDER_MODELS = {
    "demo": [
        {"id": "rule-based", "label": "Rule-based (free)", "description": "No API key required"},
    ],
    "ollama": [],  # filled from live tags
    "openai": [
        {"id": "gpt-4o-mini", "label": "GPT-4o mini", "description": "Fast & cheap"},
        {"id": "gpt-4o", "label": "GPT-4o", "description": "Strong reasoning"},
        {"id": "gpt-4.1-mini", "label": "GPT-4.1 mini", "description": "Latest mini"},
    ],
    "groq": [
        {"id": "llama-3.3-70b-versatile", "label": "Llama 3.3 70B", "description": "Strong via Groq"},
        {"id": "llama-3.1-8b-instant", "label": "Llama 3.1 8B", "description": "Fast & free-tier friendly"},
        {"id": "mixtral-8x7b-32768", "label": "Mixtral 8x7B", "description": "Good tool use"},
    ],
    "anthropic": [
        {"id": "claude-sonnet-5", "label": "Claude Sonnet 5", "description": "Best balance"},
        {"id": "claude-haiku-4-5-20251001", "label": "Claude Haiku 4.5", "description": "Fast & cheap"},
        {"id": "claude-opus-5", "label": "Claude Opus 5", "description": "Strongest reasoning"},
        {"id": "claude-sonnet-4-5-20250929", "label": "Claude Sonnet 4.5", "description": "Prior Sonnet"},
    ],
}

DEFAULT_MODELS = {
    "demo": "rule-based",
    "ollama": settings.ollama_model,
    "openai": "gpt-4o-mini",
    "groq": "llama-3.1-8b-instant",
    "anthropic": "claude-sonnet-5",
}


def openai_compatible_chat(
    *,
    base_url: str,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.2,
    timeout: int = 90,
) -> str:
    url = base_url.rstrip("/") + "/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
    }
    resp = requests.post(url, headers=headers, json=payload, timeout=timeout)
    resp.raise_for_status()
    data = resp.json()
    choices = data.get("choices") or []
    if not choices:
        return ""
    return ((choices[0].get("message") or {}).get("content") or "").strip()


def _split_system_messages(messages: List[Dict[str, str]]) -> Tuple[Optional[str], List[Dict[str, str]]]:
    system_parts: List[str] = []
    converted: List[Dict[str, str]] = []
    for msg in messages:
        role = (msg.get("role") or "user").lower()
        content = msg.get("content") or ""
        if role == "system":
            if content.strip():
                system_parts.append(content)
            continue
        if role not in ("user", "assistant"):
            role = "user"
        # Anthropic requires alternating user/assistant; merge consecutive same roles
        if converted and converted[-1]["role"] == role:
            converted[-1]["content"] += "\n\n" + content
        else:
            converted.append({"role": role, "content": content})
    if converted and converted[0]["role"] != "user":
        converted.insert(0, {"role": "user", "content": "(continue)"})
    return ("\n\n".join(system_parts) if system_parts else None), converted


def anthropic_chat(
    *,
    api_key: str,
    model: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.2,
    timeout: int = 90,
    max_tokens: int = 4096,
) -> str:
    system, converted = _split_system_messages(messages)
    url = settings.anthropic_base_url.rstrip("/") + "/v1/messages"
    headers = {
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
    }
    workspace_id = settings.anthropic_workspace_id
    if workspace_id:
        headers["anthropic-workspace-id"] = workspace_id
    payload: Dict[str, Any] = {
        "model": model,
        "max_tokens": max_tokens,
        "messages": converted or [{"role": "user", "content": "Hello"}],
    }
    # Newer Claude models reject temperature; omit it for reliability.
    if system:
        payload["system"] = system
    resp = requests.post(url, headers=headers, json=payload, timeout=timeout)
    if resp.status_code >= 400:
        detail = resp.text[:500]
        raise RuntimeError(f"Anthropic API error {resp.status_code}: {detail}")
    data = resp.json()
    blocks = data.get("content") or []
    texts = [b.get("text", "") for b in blocks if isinstance(b, dict) and b.get("type") == "text"]
    return "\n".join(t for t in texts if t).strip()


def server_api_key(provider: str) -> Optional[str]:
    provider = (provider or "").lower()
    if provider == "openai":
        return settings.openai_api_key
    if provider == "groq":
        return settings.groq_api_key
    if provider == "anthropic":
        return settings.anthropic_api_key
    return None


def call_llm(
    provider: str,
    model: str,
    messages: List[Dict[str, str]],
    api_key: Optional[str] = None,
    temperature: float = 0.2,
) -> str:
    provider = (provider or "demo").lower()

    if provider == "demo":
        raise RuntimeError("Demo mode does not call an LLM")

    if provider == "ollama":
        from ollama_agent import _call_ollama
        return _call_ollama(model, messages, temperature=temperature)

    if provider == "openai":
        key = api_key or settings.openai_api_key
        if not key:
            raise RuntimeError("OpenAI API key required. Paste your key in Integrations.")
        return openai_compatible_chat(
            base_url=settings.openai_base_url,
            api_key=key,
            model=model,
            messages=messages,
            temperature=temperature,
            timeout=settings.llm_timeout,
        )

    if provider == "groq":
        key = api_key or settings.groq_api_key
        if not key:
            raise RuntimeError("Groq API key required. Paste your key in Integrations.")
        return openai_compatible_chat(
            base_url=settings.groq_base_url,
            api_key=key,
            model=model,
            messages=messages,
            temperature=temperature,
            timeout=settings.llm_timeout,
        )

    if provider == "anthropic":
        key = api_key or settings.anthropic_api_key
        if not key:
            raise RuntimeError("Anthropic API key required. Paste your key in Integrations.")
        return anthropic_chat(
            api_key=key,
            model=model or DEFAULT_MODELS["anthropic"],
            messages=messages,
            temperature=temperature,
            timeout=settings.llm_timeout,
        )

    raise RuntimeError(f"Unknown AI provider: {provider}")


def provider_status(provider: str, api_key: Optional[str] = None) -> Dict[str, Any]:
    provider = (provider or "demo").lower()
    if provider == "demo":
        return {"connected": True, "needs_key": False, "label": "Demo (rule-based)"}
    if provider == "ollama":
        from ollama_agent import check_ollama_connection, list_available_models
        return {
            "connected": check_ollama_connection(),
            "needs_key": False,
            "label": "Ollama (local)",
            "models": list_available_models(),
        }
    if provider == "openai":
        has_key = bool(api_key or settings.openai_api_key)
        return {
            "connected": has_key,
            "needs_key": True,
            "label": "OpenAI",
            "models": PROVIDER_MODELS["openai"],
            "has_server_key": bool(settings.openai_api_key),
        }
    if provider == "groq":
        has_key = bool(api_key or settings.groq_api_key)
        return {
            "connected": has_key,
            "needs_key": True,
            "label": "Groq",
            "models": PROVIDER_MODELS["groq"],
            "has_server_key": bool(settings.groq_api_key),
        }
    if provider == "anthropic":
        has_key = bool(api_key or settings.anthropic_api_key)
        return {
            "connected": has_key,
            "needs_key": True,
            "label": "Anthropic (Claude)",
            "models": PROVIDER_MODELS["anthropic"],
            "has_server_key": bool(settings.anthropic_api_key),
        }
    return {"connected": False, "needs_key": False, "label": provider}
