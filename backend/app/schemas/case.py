from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.intel import ActionRunOut, ExtractionInfo, FactIn, FactOut, RuleExplanation


class CaseCreate(BaseModel):
    ontology_id: str
    name: str = Field(min_length=1)


class CaseSummaryOut(BaseModel):
    id: str
    ontology_id: str
    ontology_name: str
    name: str
    status: str
    threat_level: str = "unknown"
    event_count: int = 0
    created_at: datetime
    updated_at: datetime


class StateMetricOut(BaseModel):
    key: str
    label: str
    value: str


class StateFactUpdateOut(BaseModel):
    before: FactOut
    after: FactOut


class StatePatchOut(BaseModel):
    added: list[FactOut] = Field(default_factory=list)
    updated: list[StateFactUpdateOut] = Field(default_factory=list)
    removed: list[FactOut] = Field(default_factory=list)


class EventOut(BaseModel):
    id: str
    raw_text: str
    extraction_mode: str
    extraction: ExtractionInfo
    input_facts: list[FactOut] = Field(default_factory=list)
    context_facts: list[FactOut] = Field(default_factory=list)
    derived_facts: list[FactOut] = Field(default_factory=list)
    fired_rules: list[str] = Field(default_factory=list)
    rule_explanations: list[RuleExplanation] = Field(default_factory=list)
    triggered_actions: list[str] = Field(default_factory=list)
    action_runs: list[ActionRunOut] = Field(default_factory=list)
    state_patch: StatePatchOut
    summary: dict = Field(default_factory=dict)
    created_at: datetime




class CaseEntityOut(BaseModel):
    id: str
    name: str
    type_name: str
    properties_json: dict = Field(default_factory=dict)
    source: str
    confidence: float
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class CaseRelationOut(BaseModel):
    id: str
    source_entity_id: str
    source_entity_name: str
    relation_type: str
    target_entity_id: str
    target_entity_name: str
    properties_json: dict = Field(default_factory=dict)
    source: str
    confidence: float
    status: str
    created_at: datetime
    updated_at: datetime

class CaseDetailOut(BaseModel):
    id: str
    ontology_id: str
    ontology_name: str
    name: str
    status: str
    summary: dict = Field(default_factory=dict)
    metrics: list[StateMetricOut] = Field(default_factory=list)
    current_state: list[FactOut] = Field(default_factory=list)
    case_entities: list[CaseEntityOut] = Field(default_factory=list)
    case_relations: list[CaseRelationOut] = Field(default_factory=list)
    events: list[EventOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class AppendEventRequest(BaseModel):
    raw_text: str = ""
    facts: list[FactIn] = Field(default_factory=list)
    extraction_mode: Literal["auto", "rule_based", "llamaindex"] = "auto"


class AppendEventResponse(BaseModel):
    case_id: str
    event: EventOut
    current_state: list[FactOut]
    metrics: list[StateMetricOut]
    summary: dict = Field(default_factory=dict)
