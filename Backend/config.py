"""
Configuration settings for RILEY (local + Netlify/Render portfolio deploys)
"""

import os
from typing import List, Optional

try:
    from pydantic_settings import BaseSettings
except ImportError:
    from pydantic import BaseSettings


def _split_origins(value: Optional[str]) -> List[str]:
    if not value or value.strip() == "*":
        return ["*"]
    return [o.strip() for o in value.split(",") if o.strip()]


class Settings(BaseSettings):
    """Application settings with environment variable support"""

    # Persistence
    database_path: str = os.getenv("DATABASE_PATH", "data/riley.db")
    seed_on_startup: bool = os.getenv("SEED_ON_STARTUP", "true").lower() in ("1", "true", "yes")
    seed_employees_csv: str = os.getenv("SEED_EMPLOYEES_CSV", "data/seed_employees.csv")
    seed_projects_csv: str = os.getenv("SEED_PROJECTS_CSV", "data/seed_projects.csv")

    # AI provider: demo | ollama | openai | groq
    ai_provider: str = os.getenv("AI_PROVIDER", "demo")
    ollama_url: str = os.getenv("OLLAMA_URL", "http://localhost:11434/api/chat")
    ollama_model: str = os.getenv("OLLAMA_MODEL", "llama3:instruct")
    ollama_timeout: int = int(os.getenv("OLLAMA_TIMEOUT", "120"))
    llm_timeout: int = int(os.getenv("LLM_TIMEOUT", "90"))

    # Optional server-side keys (portfolio owners). Visitors can BYOK via headers.
    openai_api_key: Optional[str] = os.getenv("OPENAI_API_KEY")
    openai_base_url: str = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
    groq_api_key: Optional[str] = os.getenv("GROQ_API_KEY")
    groq_base_url: str = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1")

    # Rate limit for AI endpoints (per IP / minute) — protects free-tier owners
    ai_rate_limit_per_minute: int = int(os.getenv("AI_RATE_LIMIT_PER_MINUTE", "20"))
    # Global monthly AI call budget (demo + LLM). 0 = unlimited.
    ai_monthly_call_limit: int = int(os.getenv("AI_MONTHLY_CALL_LIMIT", "500"))
    # Optional per-visitor monthly cap (by IP). 0 = no per-IP monthly cap.
    ai_monthly_call_limit_per_ip: int = int(os.getenv("AI_MONTHLY_CALL_LIMIT_PER_IP", "50"))

    # Resource Allocation Settings
    target_utilization: float = 0.85
    default_capacity_hours: float = 40.0
    max_allocation_hours: float = 50.0

    # API Configuration
    api_title: str = "RILEY Resource Allocation API"
    api_version: str = "2.1.0"
    api_description: str = "Portfolio-ready AI resource allocation (demo + BYOK)"

    # CORS — set CORS_ORIGINS=https://your-app.netlify.app,http://localhost:3000
    cors_origins: List[str] = _split_origins(os.getenv("CORS_ORIGINS", "*"))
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


settings = Settings()
