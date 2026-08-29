"""
Multi-provider LLM chat for RILEY portfolio deploys.
Supports: demo (no LLM), ollama, openai, groq.
BYOK keys are passed per-request and never persisted.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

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
}

DEFAULT_MODELS = {
    "demo": "rule-based",
    "ollama": settings.ollama_model,
    "openai": "gpt-4o-mini",
    "groq": "llama-3.1-8b-instant",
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
    return {"connected": False, "needs_key": False, "label": provider}
