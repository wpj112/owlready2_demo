from sqlalchemy.orm import Session

from app.models import Entity, Relation


def build_context_facts(db: Session, ontology_id: str, input_facts: list[dict]) -> list[dict]:
    subjects = {fact["subject"] for fact in input_facts}
    if not subjects:
        return []

    entities = db.query(Entity).filter(Entity.ontology_id == ontology_id).all()
    entity_by_name = {entity.name: entity for entity in entities}
    selected_ids = {entity_by_name[name].id for name in subjects if name in entity_by_name}
    if not selected_ids:
        return []

    relations = db.query(Relation).filter(Relation.ontology_id == ontology_id).all()
    id_to_name = {entity.id: entity.name for entity in entities}
    facts: list[dict] = []

    for relation in relations:
        if relation.source_entity_id in selected_ids:
            facts.append(
                {
                    "subject": id_to_name.get(relation.source_entity_id, relation.source_entity_id),
                    "predicate": relation.relation_type,
                    "value": id_to_name.get(relation.target_entity_id, relation.target_entity_id),
                    "source": "context",
                    "confidence": 1.0,
                }
            )
    return facts
