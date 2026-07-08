from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Rule
from app.schemas import RuleCreate, RuleOut
from app.services.rule_validator import RuleValidationError, validate_rule_json


router = APIRouter(prefix="/api/ontologies/{ontology_id}/rules", tags=["rules"])


@router.post("/validate")
def validate_rule(body: RuleCreate):
    try:
        validate_rule_json(body.rule_json)
    except RuleValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"valid": True}


@router.post("", response_model=RuleOut)
def create_rule(ontology_id: str, body: RuleCreate, db: Session = Depends(get_db)):
    try:
        validate_rule_json(body.rule_json)
    except RuleValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    rule = Rule(ontology_id=ontology_id, **body.model_dump())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.get("", response_model=list[RuleOut])
def list_rules(ontology_id: str, db: Session = Depends(get_db)):
    return (
        db.query(Rule)
        .filter(Rule.ontology_id == ontology_id)
        .order_by(Rule.priority.asc(), Rule.created_at.asc())
        .all()
    )


@router.put("/{rule_id}", response_model=RuleOut)
def update_rule(ontology_id: str, rule_id: str, body: RuleCreate, db: Session = Depends(get_db)):
    try:
        validate_rule_json(body.rule_json)
    except RuleValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    rule = db.query(Rule).filter(Rule.ontology_id == ontology_id, Rule.id == rule_id).first()
    if not rule:
        raise HTTPException(404, "Rule not found")
    for key, value in body.model_dump().items():
        setattr(rule, key, value)
    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/{rule_id}")
def delete_rule(ontology_id: str, rule_id: str, db: Session = Depends(get_db)):
    rule = db.query(Rule).filter(Rule.ontology_id == ontology_id, Rule.id == rule_id).first()
    if not rule:
        raise HTTPException(404, "Rule not found")
    db.delete(rule)
    db.commit()
    return {"deleted": True}
