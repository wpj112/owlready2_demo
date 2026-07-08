from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Fact, IntelCase, Ontology, Rule
from app.schemas import AnalyzeRequest, AnalyzeResponse, FactOut
from app.services.action_executor import execute_actions
from app.services.context_builder import build_context_facts
from app.services.fact_extractor import extract_facts
from app.services.reasoner import run_reasoning


router = APIRouter(tags=["intel"])


@router.post("/api/ontologies/{ontology_id}/analyze", response_model=AnalyzeResponse)
def analyze_intel(ontology_id: str, body: AnalyzeRequest, db: Session = Depends(get_db)):
    ontology = db.query(Ontology).filter(Ontology.id == ontology_id).first()
    if not ontology:
        raise HTTPException(404, "Ontology not found")

    intel_case = IntelCase(ontology_id=ontology_id, raw_text=body.raw_text or "", status="running")
    db.add(intel_case)
    db.commit()
    db.refresh(intel_case)

    input_facts = [fact.model_dump() for fact in body.facts] or extract_facts(body.raw_text)
    context_facts = build_context_facts(db, ontology_id, input_facts)
    rules = (
        db.query(Rule)
        .filter(Rule.ontology_id == ontology_id, Rule.enabled == True)
        .order_by(Rule.priority.asc(), Rule.created_at.asc())
        .all()
    )
    result = run_reasoning(input_facts, context_facts, rules)

    stored_groups = {
        "input_facts": result["input_facts"],
        "context_facts": result["context_facts"],
        "derived_facts": result["derived_facts"],
    }
    for group in stored_groups.values():
        for fact in group:
            db.add(
                Fact(
                    intel_case_id=intel_case.id,
                    subject=fact.subject,
                    predicate=fact.predicate,
                    value_json=fact.value,
                    source=fact.source,
                    confidence=fact.confidence,
                )
            )
    db.commit()

    action_runs = execute_actions(
        db,
        ontology_id,
        intel_case.id,
        result["triggered_actions"],
        [fact.as_dict() for fact in result["all_facts"]],
    )

    intel_case.status = "completed"
    intel_case.summary_json = result["summary"]
    db.commit()
    db.refresh(intel_case)

    return AnalyzeResponse(
        case_id=intel_case.id,
        created_at=intel_case.created_at,
        input_facts=[FactOut(**fact.as_dict()) for fact in result["input_facts"]],
        context_facts=[FactOut(**fact.as_dict()) for fact in result["context_facts"]],
        fired_rules=result["fired_rules"],
        rule_explanations=result["rule_explanations"],
        derived_facts=[FactOut(**fact.as_dict()) for fact in result["derived_facts"]],
        triggered_actions=result["triggered_actions"],
        action_runs=action_runs,
        summary=result["summary"],
    )


@router.get("/api/cases/{case_id}")
def get_case(case_id: str, db: Session = Depends(get_db)):
    intel_case = db.query(IntelCase).filter(IntelCase.id == case_id).first()
    if not intel_case:
        raise HTTPException(404, "Case not found")
    facts = db.query(Fact).filter(Fact.intel_case_id == case_id).all()
    return {
        "case": {
            "id": intel_case.id,
            "ontology_id": intel_case.ontology_id,
            "raw_text": intel_case.raw_text,
            "status": intel_case.status,
            "summary": intel_case.summary_json or {},
            "created_at": intel_case.created_at,
        },
        "facts": [
            {
                "id": fact.id,
                "subject": fact.subject,
                "predicate": fact.predicate,
                "value": fact.value_json,
                "source": fact.source,
                "confidence": fact.confidence,
            }
            for fact in facts
        ],
    }
