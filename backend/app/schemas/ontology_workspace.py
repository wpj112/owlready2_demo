from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.rule import RuleOut


class OntologyNodeCreate(BaseModel):
    parent_id: str | None = None
    node_type: str
    name: str
    description: str | None = None
    config_json: dict = Field(default_factory=dict)


class OntologyNodeOut(OntologyNodeCreate):
    id: str
    ontology_id: str
    created_at: datetime

    class Config:
        from_attributes = True


class OntologyWorkspaceOut(BaseModel):
    ontology: dict
    nodes: list[OntologyNodeOut]
    rules: list[RuleOut]
    export_json: dict
    extraction_schema: dict
    llamaindex_schema: dict
