from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import OntologyNode, Relation


def load_relation_predicate_names(db: Session, ontology_id: str) -> set[str]:
    """Return the set of predicate names that should be treated as relations
    (edges) rather than single-valued attributes when building/merging case
    state facts.

    Includes both the ontology's declared relation_type nodes and any
    relation_type strings already used on Relation rows, so ad-hoc relation
    types created without a matching OntologyNode are still recognized.
    """
    node_names = {
        node.name
        for node in db.query(OntologyNode)
        .filter(OntologyNode.ontology_id == ontology_id, OntologyNode.node_type == "relation_type")
        .all()
    }
    used_names = {
        relation.relation_type
        for relation in db.query(Relation).filter(Relation.ontology_id == ontology_id).all()
    }
    return node_names | used_names
