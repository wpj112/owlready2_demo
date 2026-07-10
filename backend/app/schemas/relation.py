from datetime import datetime

from pydantic import BaseModel, Field


class RelationCreate(BaseModel):
    source_entity_id: str
    relation_type: str
    target_entity_id: str
    properties_json: dict = Field(default_factory=dict)


class RelationOut(RelationCreate):
    id: str
    ontology_id: str
    created_at: datetime

    class Config:
        from_attributes = True


class GraphNode(BaseModel):
    id: str
    label: str
    type_name: str
    properties_json: dict = Field(default_factory=dict)
    change_type: str = "stable"


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    label: str
    change_type: str = "stable"


class GraphResponse(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
