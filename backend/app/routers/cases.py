from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CaseEntity, CaseRelation, IntelCase, IntelEvent, Ontology
from app.schemas.case import AppendEventRequest, AppendEventResponse, CaseCreate, CaseDetailOut, CaseSummaryOut
from app.schemas.relation import GraphResponse
from app.services.case_workflow import append_event_analysis, load_current_state, _build_case_metrics
from app.services.graph_builder import build_case_graph


router = APIRouter(tags=["cases"])


def _case_name(case: IntelCase) -> str:
    if case.name and case.name.strip():
        return case.name.strip()
    if case.raw_text.strip():
        return case.raw_text.strip()[:24]
    return "持续案例"


@router.get("/api/cases", response_model=list[CaseSummaryOut])
def list_cases(db: Session = Depends(get_db)):
    cases = db.query(IntelCase).order_by(IntelCase.updated_at.desc(), IntelCase.created_at.desc()).all()
    ontologies = {ontology.id: ontology for ontology in db.query(Ontology).all()}
    counts: dict[str, int] = {}
    for event in db.query(IntelEvent).all():
        counts[event.intel_case_id] = counts.get(event.intel_case_id, 0) + 1

    return [
        CaseSummaryOut(
            id=case.id,
            ontology_id=case.ontology_id,
            ontology_name=ontologies.get(case.ontology_id).name if ontologies.get(case.ontology_id) else case.ontology_id,
            name=_case_name(case),
            status=case.status,
            threat_level=str((case.summary_json or {}).get("threat_level", "unknown")),
            event_count=counts.get(case.id, 0),
            created_at=case.created_at,
            updated_at=case.updated_at or case.created_at,
        )
        for case in cases
    ]


@router.post("/api/cases", response_model=CaseSummaryOut)
def create_case(body: CaseCreate, db: Session = Depends(get_db)):
    ontology = db.query(Ontology).filter(Ontology.id == body.ontology_id).first()
    if not ontology:
        raise HTTPException(404, "Ontology not found")

    intel_case = IntelCase(ontology_id=body.ontology_id, name=body.name.strip(), raw_text="", status="running", summary_json={})
    db.add(intel_case)
    db.commit()
    db.refresh(intel_case)

    return CaseSummaryOut(
        id=intel_case.id,
        ontology_id=intel_case.ontology_id,
        ontology_name=ontology.name,
        name=_case_name(intel_case),
        status=intel_case.status,
        threat_level="unknown",
        event_count=0,
        created_at=intel_case.created_at,
        updated_at=intel_case.updated_at,
    )


@router.get("/api/cases/{case_id}", response_model=CaseDetailOut)
def get_case(case_id: str, db: Session = Depends(get_db)):
    intel_case = db.query(IntelCase).filter(IntelCase.id == case_id).first()
    if not intel_case:
        raise HTTPException(404, "Case not found")

    ontology = db.query(Ontology).filter(Ontology.id == intel_case.ontology_id).first()
    current_state = load_current_state(db, intel_case.id)
    events = (
        db.query(IntelEvent)
        .filter(IntelEvent.intel_case_id == intel_case.id)
        .order_by(IntelEvent.created_at.desc())
        .all()
    )
    metrics = _build_case_metrics(current_state, len(events))
    case_entities = (
        db.query(CaseEntity)
        .filter(CaseEntity.intel_case_id == intel_case.id, CaseEntity.status == "active")
        .order_by(CaseEntity.name.asc())
        .all()
    )
    entity_by_id = {entity.id: entity for entity in case_entities}
    case_relations = []
    for relation in (
        db.query(CaseRelation)
        .filter(CaseRelation.intel_case_id == intel_case.id, CaseRelation.status == "active")
        .all()
    ):
        source_entity = entity_by_id.get(relation.source_entity_id)
        target_entity = entity_by_id.get(relation.target_entity_id)
        if not source_entity or not target_entity:
            continue
        case_relations.append(
            {
                "id": relation.id,
                "source_entity_id": relation.source_entity_id,
                "source_entity_name": source_entity.name,
                "relation_type": relation.relation_type,
                "target_entity_id": relation.target_entity_id,
                "target_entity_name": target_entity.name,
                "properties_json": relation.properties_json or {},
                "source": relation.source,
                "confidence": relation.confidence,
                "status": relation.status,
                "created_at": relation.created_at,
                "updated_at": relation.updated_at,
            }
        )

    return CaseDetailOut(
        id=intel_case.id,
        ontology_id=intel_case.ontology_id,
        ontology_name=ontology.name if ontology else intel_case.ontology_id,
        name=_case_name(intel_case),
        status=intel_case.status,
        summary=intel_case.summary_json or {},
        metrics=metrics,
        current_state=current_state,
        case_entities=case_entities,
        case_relations=case_relations,
        events=[
            {
                "id": event.id,
                "raw_text": event.raw_text,
                "extraction_mode": event.extraction_mode,
                "extraction": event.extraction_json or {
                    "mode": event.extraction_mode,
                    "provider": "unknown",
                    "model": None,
                    "fallback_used": False,
                    "raw_result": None,
                    "error": None,
                },
                "input_facts": (event.result_json or {}).get("input_facts", []),
                "context_facts": (event.result_json or {}).get("context_facts", []),
                "derived_facts": (event.result_json or {}).get("derived_facts", []),
                "fired_rules": (event.result_json or {}).get("fired_rules", []),
                "rule_explanations": (event.result_json or {}).get("rule_explanations", []),
                "triggered_actions": (event.result_json or {}).get("triggered_actions", []),
                "action_runs": (event.result_json or {}).get("action_runs", []),
                "state_patch": event.state_patch_json or {"added": [], "updated": [], "removed": []},
                "summary": event.summary_json or {},
                "created_at": event.created_at,
            }
            for event in events
        ],
        created_at=intel_case.created_at,
        updated_at=intel_case.updated_at or intel_case.created_at,
    )


@router.get("/api/cases/{case_id}/graph", response_model=GraphResponse)
def get_case_graph(case_id: str, event_id: str | None = Query(default=None), db: Session = Depends(get_db)):
    try:
        return build_case_graph(db, case_id, event_id)
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc


@router.delete("/api/cases/{case_id}")
def delete_case(case_id: str, db: Session = Depends(get_db)):
    intel_case = db.query(IntelCase).filter(IntelCase.id == case_id).first()
    if not intel_case:
        raise HTTPException(404, "Case not found")

    db.delete(intel_case)
    db.commit()
    return {"status": "deleted", "id": case_id}


@router.post("/api/cases/{case_id}/events/analyze", response_model=AppendEventResponse)
def append_case_event(case_id: str, body: AppendEventRequest, db: Session = Depends(get_db)):
    intel_case = db.query(IntelCase).filter(IntelCase.id == case_id).first()
    if not intel_case:
        raise HTTPException(404, "Case not found")

    try:
        result = append_event_analysis(
            db,
            intel_case,
            raw_text=body.raw_text,
            facts=[fact.model_dump() for fact in body.facts],
            extraction_mode=body.extraction_mode,
        )
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc
    except Exception as exc:
        detail = str(exc)
        status_code = 503 if "OPENAI_API_KEY" in detail or "未配置" in detail else 422
        raise HTTPException(status_code=status_code, detail=detail) from exc

    return AppendEventResponse(**result)
