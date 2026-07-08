from datetime import datetime

from pydantic import BaseModel, Field


class EntityCreate(BaseModel):
    name: str
    type_name: str
    description: str | None = None
    properties_json: dict = Field(default_factory=dict)


class EntityOut(EntityCreate):
    id: str
    ontology_id: str
    created_at: datetime

    class Config:
        from_attributes = True
