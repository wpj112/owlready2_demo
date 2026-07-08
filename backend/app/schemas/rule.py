from datetime import datetime

from pydantic import BaseModel, Field


class RuleCreate(BaseModel):
    name: str
    description: str | None = None
    rule_text: str | None = None
    rule_json: dict = Field(default_factory=dict)
    priority: int = 100
    enabled: bool = True


class RuleOut(RuleCreate):
    id: str
    ontology_id: str
    created_at: datetime

    class Config:
        from_attributes = True
