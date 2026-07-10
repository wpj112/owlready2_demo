from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import IntelCase, Ontology
from app.schemas import AnalyzeRequest, AnalyzeResponse, FactOut
from app.services.case_workflow import append_event_analysis


router = APIRouter(tags=["intel"])


@router.post("/api/ontologies/{ontology_id}/analyze", response_model=AnalyzeResponse)
def analyze_intel(ontology_id: str, body: AnalyzeRequest, db: Session = Depends(get_db)):
    ontology = db.query(Ontology).filter(Ontology.id == ontology_id).first()
    if not ontology:
        raise HTTPException(404, "Ontology not found")

    intel_case = IntelCase(
        ontology_id=ontology_id,
        name=(body.raw_text or "即时分析")[:24] or "即时分析",
        raw_text="",
        status="running",
        summary_json={},
    )
    db.add(intel_case)
    db.commit()
    db.refresh(intel_case)

    try:
        result = append_event_analysis(
            db,
            intel_case,
            raw_text=body.raw_text,
            facts=[fact.model_dump() for fact in body.facts],
            extraction_mode=body.extraction_mode,
        )
    except Exception as exc:
        detail = str(exc)
        status_code = 503 if "OPENAI_API_KEY" in detail or "未配置" in detail else 422
        raise HTTPException(status_code=status_code, detail=detail) from exc

    event = result["event"]
    return AnalyzeResponse(
        case_id=result["case_id"],
        created_at=event["created_at"],
        input_facts=[FactOut(**fact) for fact in event["input_facts"]],
        context_facts=[FactOut(**fact) for fact in event["context_facts"]],
        fired_rules=event["fired_rules"],
        rule_explanations=event["rule_explanations"],
        derived_facts=[FactOut(**fact) for fact in event["derived_facts"]],
        triggered_actions=event["triggered_actions"],
        action_runs=event["action_runs"],
        summary=event["summary"],
        extraction=event["extraction"],
    )
