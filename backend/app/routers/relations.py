from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Relation
from app.schemas import GraphResponse, RelationCreate, RelationOut
from app.services.graph_builder import build_graph


router = APIRouter(prefix="/api/ontologies/{ontology_id}", tags=["relations"])


@router.post("/relations", response_model=RelationOut)
def create_relation(ontology_id: str, body: RelationCreate, db: Session = Depends(get_db)):
    relation = Relation(ontology_id=ontology_id, **body.model_dump())
    db.add(relation)
    db.commit()
    db.refresh(relation)
    return relation


@router.get("/relations", response_model=list[RelationOut])
def list_relations(ontology_id: str, db: Session = Depends(get_db)):
    return db.query(Relation).filter(Relation.ontology_id == ontology_id).all()


@router.put("/relations/{relation_id}", response_model=RelationOut)
def update_relation(ontology_id: str, relation_id: str, body: RelationCreate, db: Session = Depends(get_db)):
    relation = db.query(Relation).filter(Relation.ontology_id == ontology_id, Relation.id == relation_id).first()
    if not relation:
        raise HTTPException(404, "Relation not found")
    for key, value in body.model_dump().items():
        setattr(relation, key, value)
    db.commit()
    db.refresh(relation)
    return relation


@router.delete("/relations/{relation_id}")
def delete_relation(ontology_id: str, relation_id: str, db: Session = Depends(get_db)):
    relation = db.query(Relation).filter(Relation.ontology_id == ontology_id, Relation.id == relation_id).first()
    if not relation:
        raise HTTPException(404, "Relation not found")
    db.delete(relation)
    db.commit()
    return {"deleted": True}


@router.get("/graph", response_model=GraphResponse)
def get_graph(ontology_id: str, db: Session = Depends(get_db)):
    return build_graph(db, ontology_id)
