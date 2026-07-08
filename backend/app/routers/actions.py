from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Action
from app.schemas import ActionCreate, ActionOut


router = APIRouter(prefix="/api/ontologies/{ontology_id}/actions", tags=["actions"])


@router.post("", response_model=ActionOut)
def create_action(ontology_id: str, body: ActionCreate, db: Session = Depends(get_db)):
    action = Action(ontology_id=ontology_id, **body.model_dump())
    db.add(action)
    db.commit()
    db.refresh(action)
    return action


@router.get("", response_model=list[ActionOut])
def list_actions(ontology_id: str, db: Session = Depends(get_db)):
    return db.query(Action).filter(Action.ontology_id == ontology_id).all()


@router.put("/{action_id}", response_model=ActionOut)
def update_action(ontology_id: str, action_id: str, body: ActionCreate, db: Session = Depends(get_db)):
    action = db.query(Action).filter(Action.ontology_id == ontology_id, Action.id == action_id).first()
    if not action:
        raise HTTPException(404, "Action not found")
    for key, value in body.model_dump().items():
        setattr(action, key, value)
    db.commit()
    db.refresh(action)
    return action


@router.delete("/{action_id}")
def delete_action(ontology_id: str, action_id: str, db: Session = Depends(get_db)):
    action = db.query(Action).filter(Action.ontology_id == ontology_id, Action.id == action_id).first()
    if not action:
        raise HTTPException(404, "Action not found")
    db.delete(action)
    db.commit()
    return {"deleted": True}
