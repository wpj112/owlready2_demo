from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import CaseEntity, CaseRelation, Entity
from app.services.graph_builder import SYSTEM_SUBJECT

TYPE_PREDICATES = {"entity_type", "type", "类型"}
SKIP_PROPERTY_PREDICATES = {"mentioned"} | TYPE_PREDICATES


def _fact_key(fact: dict) -> tuple[str, str, str]:
    return (str(fact["subject"]), str(fact["predicate"]), repr(fact.get("value")))


def sync_case_state_index(
    db: Session,
    *,
    case_id: str,
    ontology_id: str,
    current_state: list[dict],
    relation_predicates: set[str],
) -> None:
    """Rebuild a case-local entity/relation view from active state facts.

    Facts remain the source of truth. The case entity/relation tables are a
    query-friendly projection used by graph/UI code so different cases never
    share instance state.
    """
    now = datetime.now(timezone.utc)
    global_types = {
        entity.name: entity.type_name
        for entity in db.query(Entity).filter(Entity.ontology_id == ontology_id).all()
    }

    entity_props: dict[str, dict] = {}
    entity_types: dict[str, str] = {}
    entity_sources: dict[str, str] = {}
    entity_confidences: dict[str, float] = {}
    relation_rows: dict[tuple[str, str, str], dict] = {}

    def ensure_entity(name: str, source: str = "state", confidence: float = 1.0) -> None:
        if not name or name == SYSTEM_SUBJECT:
            return
        entity_props.setdefault(name, {})
        entity_types.setdefault(name, global_types.get(name, "state_entity"))
        entity_sources.setdefault(name, source)
        entity_confidences[name] = max(entity_confidences.get(name, 0.0), float(confidence or 0.0))

    for fact in current_state:
        subject = str(fact["subject"])
        if subject == SYSTEM_SUBJECT:
            continue
        predicate = str(fact["predicate"])
        value = fact.get("value")
        source = str(fact.get("source", "state"))
        confidence = float(fact.get("confidence", 1.0) or 0.0)

        ensure_entity(subject, source, confidence)
        if predicate in TYPE_PREDICATES and isinstance(value, str):
            entity_types[subject] = value
            continue

        if predicate in relation_predicates and isinstance(value, str):
            ensure_entity(value, source, confidence)
            relation_rows[(subject, predicate, value)] = {
                "source": source,
                "confidence": confidence,
            }
            continue

        if predicate not in SKIP_PROPERTY_PREDICATES:
            entity_props.setdefault(subject, {})[predicate] = value

    db.query(CaseRelation).filter(CaseRelation.intel_case_id == case_id).delete(synchronize_session=False)
    db.query(CaseEntity).filter(CaseEntity.intel_case_id == case_id).delete(synchronize_session=False)
    db.flush()

    case_entities: dict[str, CaseEntity] = {}
    for name in sorted(entity_props):
        entity = CaseEntity(
            intel_case_id=case_id,
            name=name,
            type_name=entity_types.get(name, "state_entity"),
            properties_json=entity_props.get(name, {}),
            source=entity_sources.get(name, "state"),
            confidence=entity_confidences.get(name, 1.0),
            status="active",
            created_at=now,
            updated_at=now,
        )
        db.add(entity)
        case_entities[name] = entity
    db.flush()

    for (source_name, predicate, target_name), meta in relation_rows.items():
        source_entity = case_entities.get(source_name)
        target_entity = case_entities.get(target_name)
        if not source_entity or not target_entity:
            continue
        db.add(
            CaseRelation(
                intel_case_id=case_id,
                source_entity_id=source_entity.id,
                relation_type=predicate,
                target_entity_id=target_entity.id,
                properties_json={},
                source=meta["source"],
                confidence=meta["confidence"],
                status="active",
                created_at=now,
                updated_at=now,
            )
        )
