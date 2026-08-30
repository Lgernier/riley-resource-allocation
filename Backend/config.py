"""
Configuration settings for RILEY (local + Netlify/Render portfolio deploys)
"""

import json
import os
from typing import Any, List, Optional

from pydantic_settings import BaseSettings


def parse_cors_origins(value: Any) -> List[str]:
    """Accept *, comma-separated hosts, or JSON list (Render/pydantic-settings safe)."""
    if value is None:
        return ["*"]
    if isinstance(value, list):
        return [str(o).strip() for o in value if str(o).strip()] or ["*"]
    if isinstance(value, str):
        text = value.strip()
        if not text or text == "*":
            return ["*"]
        if text.startswith("["):
            try:
                parsed = json.loads(text)
                if isinstance(parsed, list):
                    return [str(o).strip() for o in parsed if str(o).strip()] or ["*"]
            except json.JSONDecodeError:
                pass
        return [o.strip() for o in text.split(",") if o.strip()] or ["*"]
    return ["*"]


class Settings(BaseSettings):
    """Application settings with environment variable support"""

    # Persistence
    database_path: str = os.getenv("DATABASE_PATH", "data/riley.db")
    seed_on_startup: bool = os.getenv("SEED_ON_STARTUP", "true").lower() in ("1", "true", "yes")
    seed_employees_csv: str = os.getenv("SEED_EMPLOYEES_CSV", "data/seed_employees.csv")
    seed_projects_csv: str = os.getenv("SEED_PROJECTS_CSV", "data/seed_projects.csv")

    # AI provider: anthropic | demo | ollama | openai | groq
    ai_provider: str = os.getenv("AI_PROVIDER", "anthropic")
    ollama_url: str = os.getenv("OLLAMA_URL", "http://localhost:11434/api/chat")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "llama3:instruct")
    ollama_timeout: int = int(os.getenv("OLLAMA_TIMEOUT", "120"))
    llm_timeout: int = int(os.getenv("LLM_TIMEOUT", "90"))

    # Optional server-side keys (portfolio owners). Visitors can BYOK via headers.
    openai_api_key: Optional[str] = os.getenv("OPENAI_API_KEY")
    openai_base_url: str = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
    groq_api_key: Optional[str] = os.getenv("GROQ_API_KEY")
    groq_base_url: str = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1")
    anthropic_api_key: Optional[str] = os.getenv("ANTHROPIC_API_KEY")
    anthropic_base_url: str = os.getenv("ANTHROPIC_BASE_URL", "https://api.anthropic.com")
    # Required for multi-workspace / identity-linked Anthropic keys (wrkspc_...)
    anthropic_workspace_id: Optional[str] = os.getenv("ANTHROPIC_WORKSPACE_ID")

    # Rate limit for AI endpoints (per IP / minute) — protects free-tier owners
    ai_rate_limit_per_minute: int = int(os.getenv("AI_RATE_LIMIT_PER_MINUTE", "8"))
    # Global monthly AI call budget (hosted key). 0 = unlimited.
    ai_monthly_call_limit: int = int(os.getenv("AI_MONTHLY_CALL_LIMIT", "400"))
    # Optional per-visitor monthly cap (by IP). 0 = no per-IP monthly cap.
    ai_monthly_call_limit_per_ip: int = int(os.getenv("AI_MONTHLY_CALL_LIMIT_PER_IP", "25"))
    # Per browser-session monthly cap (X-Riley-Session). 0 = no session cap.
    ai_monthly_call_limit_per_session: int = int(os.getenv("AI_MONTHLY_CALL_LIMIT_PER_SESSION", "10"))
    # Max user message length for chat/allocate (abuse guardrail)
    ai_max_message_chars: int = int(os.getenv("AI_MAX_MESSAGE_CHARS", "4000"))

    # Resource Allocation Settings
    target_utilization: float = 0.85
    default_capacity_hours: float = 40.0
    max_allocation_hours: float = 50.0

    # API Configuration
    api_title: str = "RILEY Resource Allocation API"
    api_version: str = "2.1.0"
    api_description: str = "Portfolio-ready AI resource allocation (demo + BYOK)"

    # Keep as str so CORS_ORIGINS=* does not trip pydantic-settings JSON list decoding
    cors_origins: str = "*"
    cors_allow_credentials: bool = True
    cors_allow_methods: list = ["*"]
    cors_allow_headers: list = ["*"]

    # Task Estimation Defaults
    low_complexity_hours: float = 4.0
    medium_complexity_hours: float = 8.0
    high_complexity_hours: float = 16.0

    understaffed_threshold: float = 1.0
    optimal_min_threshold: float = 0.7
    overstaffed_threshold: float = 0.7

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

    def cors_origin_list(self) -> List[str]:
        return parse_cors_origins(self.cors_origins)


settings = Settings()
