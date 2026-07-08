from datetime import datetime

from pydantic import BaseModel, Field


class ActionCreate(BaseModel):
    name: str
    description: str | None = None
    handler_name: str
    config_json: dict = Field(default_factory=dict)
    enabled: bool = True


class ActionOut(ActionCreate):
    id: str
    ontology_id: str
    created_at: datetime

    class Config:
        from_attributes = True
