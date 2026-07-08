from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Ontology
from app.schemas import OntologyCreate, OntologyOut


router = APIRouter(prefix="/api/ontologies", tags=["ontologies"])


@router.post("", response_model=OntologyOut)
def create_ontology(body: OntologyCreate, db: Session = Depends(get_db)):
    ontology = Ontology(**body.model_dump())
    db.add(ontology)
    db.commit()
    db.refresh(ontology)
    return ontology


@router.get("", response_model=list[OntologyOut])
def list_ontologies(db: Session = Depends(get_db)):
    return db.query(Ontology).order_by(Ontology.created_at.desc()).all()


@router.get("/{ontology_id}", response_model=OntologyOut)
def get_ontology(ontology_id: str, db: Session = Depends(get_db)):
    ontology = db.query(Ontology).filter(Ontology.id == ontology_id).first()
    if not ontology:
        raise HTTPException(404, "Ontology not found")
    return ontology
