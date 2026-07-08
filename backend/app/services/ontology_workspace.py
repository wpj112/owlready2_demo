from __future__ import annotations

from collections import defaultdict

from app.models import OntologyNode, Rule


CATEGORY_LABELS = {
    "entity_type": "实体类型",
    "relation_type": "关系类型",
    "attribute_type": "属性类型",
    "action_type": "动作类型",
}


def _normalize_node(node: OntologyNode) -> dict:
    data = {
        "id": node.id,
        "parent_id": node.parent_id,
        "node_type": node.node_type,
        "name": node.name,
        "description": node.description,
        "config": node.config_json or {},
        "children": [],
    }
    return data


def _build_tree(nodes: list[OntologyNode], node_type: str) -> list[dict]:
    filtered = [_normalize_node(node) for node in nodes if node.node_type == node_type]
    by_parent: dict[str | None, list[dict]] = defaultdict(list)
    by_id = {node["id"]: node for node in filtered}

    for node in filtered:
        by_parent[node["parent_id"]].append(node)

    for parent_id, children in by_parent.items():
        if parent_id and parent_id in by_id:
            by_id[parent_id]["children"] = children

    return by_parent[None]


def build_workspace_payload(ontology, nodes: list[OntologyNode], rules: list[Rule]) -> tuple[dict, dict]:
    node_groups = {
        node_type: _build_tree(nodes, node_type)
        for node_type in CATEGORY_LABELS
    }

    export_json = {
        "ontology": {
            "id": ontology.id,
            "name": ontology.name,
            "domain": ontology.domain,
            "description": ontology.description,
        },
        "ontology_space": {
            "entity_types": node_groups["entity_type"],
            "relation_types": node_groups["relation_type"],
            "attribute_types": node_groups["attribute_type"],
            "action_types": node_groups["action_type"],
            "rules": [
                {
                    "id": rule.id,
                    "name": rule.name,
                    "description": rule.description,
                    "priority": rule.priority,
                    "enabled": rule.enabled,
                    "rule_json": rule.rule_json or {},
                }
                for rule in rules
            ],
        },
    }

    extraction_schema = {
        "entity_types": [
            {
                "name": node.name,
                "description": node.description,
                "aliases": (node.config_json or {}).get("aliases", []),
                "patterns": (node.config_json or {}).get("patterns", []),
                "attributes": (node.config_json or {}).get("attributes", []),
            }
            for node in nodes
            if node.node_type == "entity_type"
        ],
        "relation_types": [
            {
                "name": node.name,
                "description": node.description,
                "aliases": (node.config_json or {}).get("aliases", []),
                "source_type": (node.config_json or {}).get("source_type"),
                "target_type": (node.config_json or {}).get("target_type"),
                "patterns": (node.config_json or {}).get("patterns", []),
            }
            for node in nodes
            if node.node_type == "relation_type"
        ],
        "attribute_types": [
            {
                "name": node.name,
                "description": node.description,
                "aliases": (node.config_json or {}).get("aliases", []),
                "value_type": (node.config_json or {}).get("value_type", "string"),
                "allowed_values": (node.config_json or {}).get("allowed_values", []),
                "patterns": (node.config_json or {}).get("patterns", []),
            }
            for node in nodes
            if node.node_type == "attribute_type"
        ],
        "action_types": [
            {
                "name": node.name,
                "description": node.description,
                "handler_hint": (node.config_json or {}).get("handler_hint"),
                "params": (node.config_json or {}).get("params", {}),
            }
            for node in nodes
            if node.node_type == "action_type"
        ],
        "rules": [
            {
                "name": rule.name,
                "description": rule.description,
                "priority": rule.priority,
                "enabled": rule.enabled,
                "scope": (rule.rule_json or {}).get("scope", []),
            }
            for rule in rules
        ],
    }

    return export_json, extraction_schema
