from __future__ import annotations

from sqlalchemy.orm import Session

from app.config import (
    DEFAULT_LLM_PROVIDER,
    DEFAULT_OLLAMA_BASE_URL,
    DEFAULT_OLLAMA_MODEL,
    DEFAULT_OPENAI_MODEL,
    LLAMAINDEX_TEMPERATURE,
    OPENAI_API_KEY,
)
from app.models import LlmSetting


def _default_model_for_provider(provider: str) -> str:
    return DEFAULT_OLLAMA_MODEL if provider == "ollama" else DEFAULT_OPENAI_MODEL


def get_or_create_llm_settings(db: Session) -> LlmSetting:
    settings = db.query(LlmSetting).first()
    if settings:
        return settings

    provider = DEFAULT_LLM_PROVIDER if DEFAULT_LLM_PROVIDER in {"openai", "ollama"} else "openai"
    settings = LlmSetting(
        provider=provider,
        model=_default_model_for_provider(provider),
        temperature=LLAMAINDEX_TEMPERATURE,
        base_url=DEFAULT_OLLAMA_BASE_URL if provider == "ollama" else None,
        api_key=OPENAI_API_KEY or None,
    )
    db.add(settings)
    db.commit()
    db.refresh(settings)
    return settings


def update_llm_settings(
    db: Session,
    *,
    provider: str,
    model: str,
    temperature: float,
    base_url: str | None,
    api_key: str | None,
) -> LlmSetting:
    settings = get_or_create_llm_settings(db)
    settings.provider = provider
    settings.model = model.strip() or _default_model_for_provider(provider)
    settings.temperature = temperature
    settings.base_url = base_url.strip() if base_url and base_url.strip() else None

    if provider == "openai":
        if api_key is not None:
            cleaned = api_key.strip()
            settings.api_key = cleaned or None
        if not settings.api_key and OPENAI_API_KEY:
            settings.api_key = OPENAI_API_KEY
    else:
        settings.api_key = None
        if not settings.base_url:
            settings.base_url = DEFAULT_OLLAMA_BASE_URL

    db.add(settings)
    db.commit()
    db.refresh(settings)
    return settings


def serialize_llm_settings(settings: LlmSetting) -> dict:
    return {
        "provider": settings.provider,
        "model": settings.model,
        "temperature": settings.temperature,
        "base_url": settings.base_url,
        "api_key_configured": bool(settings.api_key or OPENAI_API_KEY) if settings.provider == "openai" else False,
    }


def resolve_runtime_llm_settings(db: Session) -> dict:
    settings = get_or_create_llm_settings(db)
    provider = settings.provider if settings.provider in {"openai", "ollama"} else "openai"
    runtime = {
        "provider": provider,
        "model": settings.model.strip() or _default_model_for_provider(provider),
        "temperature": settings.temperature,
        "base_url": settings.base_url,
        "api_key": None,
    }

    if provider == "openai":
        runtime["api_key"] = (settings.api_key or OPENAI_API_KEY or "").strip()
    else:
        runtime["base_url"] = (settings.base_url or DEFAULT_OLLAMA_BASE_URL).strip()

    return runtime
