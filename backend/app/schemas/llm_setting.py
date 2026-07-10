from typing import Literal

from pydantic import BaseModel, Field, field_validator


class LlmSettingUpdate(BaseModel):
    provider: Literal["openai", "ollama"]
    model: str = Field(min_length=1)
    temperature: float = Field(default=0.0, ge=0.0, le=2.0)
    base_url: str | None = None
    api_key: str | None = None

    @field_validator("model")
    @classmethod
    def validate_model(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("model 不能为空")
        return cleaned

    @field_validator("base_url")
    @classmethod
    def normalize_base_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class LlmSettingOut(BaseModel):
    provider: str
    model: str
    temperature: float
    base_url: str | None = None
    api_key_configured: bool = False
