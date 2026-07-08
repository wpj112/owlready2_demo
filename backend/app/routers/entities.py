from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Entity, Relation
from app.schemas import EntityCreate, EntityOut


router = APIRouter(prefix="/api/ontologies/{ontology_id}/entities", tags=["entities"])


@router.post("", response_model=EntityOut)
def create_entity(ontology_id: str, body: EntityCreate, db: Session = Depends(get_db)):
    entity = Entity(ontology_id=ontology_id, **body.model_dump())
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


@router.get("", response_model=list[EntityOut])
def list_entities(ontology_id: str, db: Session = Depends(get_db)):
    return db.query(Entity).filter(Entity.ontology_id == ontology_id).all()


@router.put("/{entity_id}", response_model=EntityOut)
def update_entity(ontology_id: str, entity_id: str, body: EntityCreate, db: Session = Depends(get_db)):
    entity = db.query(Entity).filter(Entity.ontology_id == ontology_id, Entity.id == entity_id).first()
    if not entity:
        raise HTTPException(404, "Entity not found")
    for key, value in body.model_dump().items():
        setattr(entity, key, value)
    db.commit()
    db.refresh(entity)
    return entity


@router.delete("/{entity_id}")
def delete_entity(ontology_id: str, entity_id: str, db: Session = Depends(get_db)):
    entity = db.query(Entity).filter(Entity.ontology_id == ontology_id, Entity.id == entity_id).first()
    if not entity:
        raise HTTPException(404, "Entity not found")

    db.query(Relation).filter(
        Relation.ontology_id == ontology_id,
        or_(Relation.source_entity_id == entity_id, Relation.target_entity_id == entity_id),
    ).delete(synchronize_session=False)
    db.delete(entity)
    db.commit()
    return {"deleted": True}
