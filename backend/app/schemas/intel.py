from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class FactIn(BaseModel):
    subject: str
    predicate: str
    value: object
    source: str = "input"
    confidence: float = 1.0


class FactOut(FactIn):
    class Config:
        from_attributes = True


class ConditionEvaluation(BaseModel):
    subject: str
    predicate: str
    operator: str
    expected: object
    matched: bool
    matched_fact: FactOut | None = None
    checked_facts: list[FactOut] = Field(default_factory=list)


class RuleExplanation(BaseModel):
    rule_name: str
    match_mode: str = "all"
    condition_evaluations: list[ConditionEvaluation] = Field(default_factory=list)
    matched_conditions: list[FactOut] = Field(default_factory=list)
    derived_facts: list[FactOut] = Field(default_factory=list)
    triggered_actions: list[str] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    raw_text: str = ""
    facts: list[FactIn] = Field(default_factory=list)
    extraction_mode: Literal["auto", "rule_based", "llamaindex"] = "auto"


class ActionRunOut(BaseModel):
    action_name: str
    status: str
    output: dict


class ExtractionInfo(BaseModel):
    mode: str
    provider: str
    model: str | None = None
    fallback_used: bool = False
    raw_result: dict | None = None
    error: str | None = None


class AnalyzeResponse(BaseModel):
    case_id: str
    created_at: datetime
    input_facts: list[FactOut]
    context_facts: list[FactOut]
    fired_rules: list[str]
    rule_explanations: list[RuleExplanation]
    derived_facts: list[FactOut]
    triggered_actions: list[str]
    action_runs: list[ActionRunOut]
    summary: dict
    extraction: ExtractionInfo
