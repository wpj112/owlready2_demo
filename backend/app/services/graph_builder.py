from sqlalchemy.orm import Session

from app.models import Entity, Relation


def build_graph(db: Session, ontology_id: str) -> dict:
    entities = db.query(Entity).filter(Entity.ontology_id == ontology_id).all()
    relations = db.query(Relation).filter(Relation.ontology_id == ontology_id).all()

    nodes = [
        {
            "id": entity.id,
            "label": entity.name,
            "type_name": entity.type_name,
            "properties_json": entity.properties_json or {},
        }
        for entity in entities
    ]
    edges = [
        {
            "id": relation.id,
            "source": relation.source_entity_id,
            "target": relation.target_entity_id,
            "label": relation.relation_type,
        }
        for relation in relations
    ]
    return {"nodes": nodes, "edges": edges}
