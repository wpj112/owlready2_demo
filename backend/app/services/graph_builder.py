from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import CaseEntity, CaseRelation, Entity, Fact, IntelCase, IntelEvent, OntologyNode, Relation


# Subject used by reasoner.py to carry global/system-level conclusions
# (e.g. threat_level) rather than a real instance entity. These should not
# be rendered as graph nodes. TODO: replace with an explicit Fact flag
# instead of a hardcoded sentinel string.
SYSTEM_SUBJECT = "系统"


def build_graph(db: Session, ontology_id: str) -> dict:
    entities = db.query(Entity).filter(Entity.ontology_id == ontology_id).all()
    relations = db.query(Relation).filter(Relation.ontology_id == ontology_id).all()

    nodes = [
        {
            "id": entity.id,
            "label": entity.name,
            "type_name": entity.type_name,
            "properties_json": entity.properties_json or {},
            "change_type": "stable",
        }
        for entity in entities
    ]
    edges = [
        {
            "id": relation.id,
            "source": relation.source_entity_id,
            "target": relation.target_entity_id,
            "label": relation.relation_type,
            "change_type": "stable",
        }
        for relation in relations
    ]
    return {"nodes": nodes, "edges": edges}


def _fact_to_dict(fact: Fact) -> dict:
    return {
        "subject": fact.subject,
        "predicate": fact.predicate,
        "value": fact.value_json,
        "source": fact.source,
        "confidence": fact.confidence,
    }


def _build_change_maps(state_patch: dict) -> tuple[dict[str, str], dict[tuple[str, str, str], str]]:
    node_changes: dict[str, str] = {}
    edge_changes: dict[tuple[str, str, str], str] = {}

    def mark_node(name: str, status: str) -> None:
        existing = node_changes.get(name)
        priority = {"removed": 3, "added": 2, "updated": 1, "stable": 0}
        if existing is None or priority[status] > priority.get(existing, 0):
            node_changes[name] = status

    for fact in state_patch.get("added", []):
        mark_node(str(fact["subject"]), "added")
        if isinstance(fact.get("value"), str):
            mark_node(str(fact["value"]), "added")
            edge_changes[(str(fact["subject"]), str(fact["predicate"]), str(fact["value"]))] = "added"

    for fact in state_patch.get("removed", []):
        mark_node(str(fact["subject"]), "removed")
        if isinstance(fact.get("value"), str):
            mark_node(str(fact["value"]), "removed")
            edge_changes[(str(fact["subject"]), str(fact["predicate"]), str(fact["value"]))] = "removed"

    for item in state_patch.get("updated", []):
        before = item.get("before") or {}
        after = item.get("after") or {}
        if before.get("subject"):
            mark_node(str(before["subject"]), "updated")
        if after.get("subject"):
            mark_node(str(after["subject"]), "updated")
        if isinstance(after.get("value"), str):
            mark_node(str(after["value"]), "updated")
            edge_changes[(str(after["subject"]), str(after["predicate"]), str(after["value"]))] = "updated"
        if isinstance(before.get("value"), str):
            mark_node(str(before["value"]), "updated")

    return node_changes, edge_changes


def build_case_graph(db: Session, case_id: str, event_id: str | None = None) -> dict:
    intel_case = db.query(IntelCase).filter(IntelCase.id == case_id).first()
    if not intel_case:
        raise ValueError("Case not found")

    if event_id:
        event = db.query(IntelEvent).filter(IntelEvent.id == event_id, IntelEvent.intel_case_id == case_id).first()
    else:
        event = (
            db.query(IntelEvent)
            .filter(IntelEvent.intel_case_id == case_id)
            .order_by(IntelEvent.created_at.desc())
            .first()
        )
    state_patch = (event.state_patch_json if event else None) or {"added": [], "updated": [], "removed": []}
    node_changes, edge_changes = _build_change_maps(state_patch)

    case_entities = (
        db.query(CaseEntity)
        .filter(CaseEntity.intel_case_id == case_id, CaseEntity.status == "active")
        .all()
    )
    entity_by_id = {entity.id: entity for entity in case_entities}
    entity_by_name = {entity.name: entity for entity in case_entities}

    nodes = [
        {
            "id": entity.name,
            "label": entity.name,
            "type_name": entity.type_name,
            "properties_json": entity.properties_json or {},
            "change_type": node_changes.get(entity.name, "stable"),
        }
        for entity in sorted(case_entities, key=lambda item: item.name)
    ]

    edges = []
    case_relations = (
        db.query(CaseRelation)
        .filter(CaseRelation.intel_case_id == case_id, CaseRelation.status == "active")
        .all()
    )
    for relation in case_relations:
        source_entity = entity_by_id.get(relation.source_entity_id)
        target_entity = entity_by_id.get(relation.target_entity_id)
        if not source_entity or not target_entity:
            continue
        key = (source_entity.name, relation.relation_type, target_entity.name)
        edges.append(
            {
                "id": f"{source_entity.name}::{relation.relation_type}::{target_entity.name}",
                "source": source_entity.name,
                "target": target_entity.name,
                "label": relation.relation_type,
                "change_type": edge_changes.get(key, "stable"),
            }
        )

    # Keep removed edges visible for the selected event even though they are no
    # longer active case relations.
    for fact in state_patch.get("removed", []):
        subject = str(fact["subject"])
        value = fact.get("value")
        if subject == SYSTEM_SUBJECT or not isinstance(value, str):
            continue
        predicate = str(fact["predicate"])
        key = (subject, predicate, value)
        if key not in edge_changes:
            continue
        if subject not in entity_by_name:
            nodes.append(
                {
                    "id": subject,
                    "label": subject,
                    "type_name": "state_entity",
                    "properties_json": {},
                    "change_type": "removed",
                }
            )
        if value not in entity_by_name:
            nodes.append(
                {
                    "id": value,
                    "label": value,
                    "type_name": "state_entity",
                    "properties_json": {},
                    "change_type": "removed",
                }
            )
        edges.append(
            {
                "id": f"{subject}::{predicate}::{value}::removed",
                "source": subject,
                "target": value,
                "label": predicate,
                "change_type": "removed",
            }
        )

    return {"nodes": nodes, "edges": edges}
