from datetime import datetime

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


class RuleExplanation(BaseModel):
    rule_name: str
    matched_conditions: list[FactOut] = Field(default_factory=list)
    derived_facts: list[FactOut] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    raw_text: str = ""
    facts: list[FactIn] = Field(default_factory=list)


class ActionRunOut(BaseModel):
    action_name: str
    status: str
    output: dict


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
