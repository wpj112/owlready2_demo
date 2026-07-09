from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Ontology, OntologyNode, Rule
from app.schemas.ontology_workspace import OntologyNodeCreate, OntologyNodeOut, OntologyWorkspaceOut
from app.schemas.rule import RuleOut
from app.services.ontology_workspace import build_workspace_payload


router = APIRouter(prefix="/api/ontologies/{ontology_id}", tags=["ontology-workspace"])


@router.get("/workspace", response_model=OntologyWorkspaceOut)
def get_workspace(ontology_id: str, db: Session = Depends(get_db)):
    ontology = db.query(Ontology).filter(Ontology.id == ontology_id).first()
    if not ontology:
        raise HTTPException(404, "Ontology not found")

    nodes = (
        db.query(OntologyNode)
        .filter(OntologyNode.ontology_id == ontology_id)
        .order_by(OntologyNode.created_at.asc())
        .all()
    )
    rules = (
        db.query(Rule)
        .filter(Rule.ontology_id == ontology_id)
        .order_by(Rule.priority.asc(), Rule.created_at.asc())
        .all()
    )
    export_json, extraction_schema, llamaindex_schema = build_workspace_payload(ontology, nodes, rules)
    return OntologyWorkspaceOut(
        ontology={
            "id": ontology.id,
            "name": ontology.name,
            "domain": ontology.domain,
            "description": ontology.description,
            "created_at": ontology.created_at,
        },
        nodes=nodes,
        rules=[RuleOut.model_validate(rule) for rule in rules],
        export_json=export_json,
        extraction_schema=extraction_schema,
        llamaindex_schema=llamaindex_schema,
    )


@router.get("/nodes", response_model=list[OntologyNodeOut])
def list_nodes(ontology_id: str, db: Session = Depends(get_db)):
    return (
        db.query(OntologyNode)
        .filter(OntologyNode.ontology_id == ontology_id)
        .order_by(OntologyNode.created_at.asc())
        .all()
    )


@router.post("/nodes", response_model=OntologyNodeOut)
def create_node(ontology_id: str, body: OntologyNodeCreate, db: Session = Depends(get_db)):
    ontology = db.query(Ontology).filter(Ontology.id == ontology_id).first()
    if not ontology:
        raise HTTPException(404, "Ontology not found")
    if body.parent_id:
        parent = (
            db.query(OntologyNode)
            .filter(OntologyNode.ontology_id == ontology_id, OntologyNode.id == body.parent_id)
            .first()
        )
        if not parent:
            raise HTTPException(404, "Parent node not found")
    node = OntologyNode(ontology_id=ontology_id, **body.model_dump())
    db.add(node)
    db.commit()
    db.refresh(node)
    return node


@router.put("/nodes/{node_id}", response_model=OntologyNodeOut)
def update_node(ontology_id: str, node_id: str, body: OntologyNodeCreate, db: Session = Depends(get_db)):
    node = (
        db.query(OntologyNode)
        .filter(OntologyNode.ontology_id == ontology_id, OntologyNode.id == node_id)
        .first()
    )
    if not node:
        raise HTTPException(404, "Ontology node not found")
    if body.parent_id == node_id:
        raise HTTPException(422, "Node cannot be its own parent")
    if body.parent_id:
        parent = (
            db.query(OntologyNode)
            .filter(OntologyNode.ontology_id == ontology_id, OntologyNode.id == body.parent_id)
            .first()
        )
        if not parent:
            raise HTTPException(404, "Parent node not found")
    for key, value in body.model_dump().items():
        setattr(node, key, value)
    db.commit()
    db.refresh(node)
    return node


@router.delete("/nodes/{node_id}")
def delete_node(ontology_id: str, node_id: str, db: Session = Depends(get_db)):
    node = (
        db.query(OntologyNode)
        .filter(OntologyNode.ontology_id == ontology_id, OntologyNode.id == node_id)
        .first()
    )
    if not node:
        raise HTTPException(404, "Ontology node not found")
    db.delete(node)
    db.commit()
    return {"deleted": True}
