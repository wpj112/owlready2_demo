from __future__ import annotations

from collections import defaultdict

from app.models import OntologyNode, Rule


CATEGORY_LABELS = {
    "entity_type": "实体类型",
    "relation_type": "关系类型",
    "attribute_type": "属性类型",
    "action_type": "动作类型",
}


VALUE_TYPE_MAP = {
    "string": "str",
    "integer": "int",
    "number": "float",
    "boolean": "bool",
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


def _build_extraction_schema(nodes: list[OntologyNode], rules: list[Rule]) -> dict:
    return {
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


def _build_llamaindex_schema(nodes: list[OntologyNode], extraction_schema: dict) -> dict:
    entity_names = [item["name"] for item in extraction_schema["entity_types"]]
    relation_names = [item["name"] for item in extraction_schema["relation_types"]]
    attribute_names = [item["name"] for item in extraction_schema["attribute_types"]]

    attribute_specs = {
        item["name"]: {
            "value_type": item["value_type"],
            "python_type": VALUE_TYPE_MAP.get(item["value_type"], "str"),
            "allowed_values": item["allowed_values"],
            "description": item["description"],
        }
        for item in extraction_schema["attribute_types"]
    }

    pydantic_code = f'''from typing import Literal
from pydantic import BaseModel, Field


EntityType = Literal[{", ".join(repr(name) for name in entity_names) or repr("UnknownEntity")}]
RelationType = Literal[{", ".join(repr(name) for name in relation_names) or repr("UnknownRelation")}]
PredicateType = Literal[{", ".join(repr(name) for name in attribute_names + relation_names) or repr("unknown_predicate")}]


class ExtractedEntity(BaseModel):
    name: str = Field(description="文本中识别到的实体名称")
    entity_type: EntityType
    aliases: list[str] = Field(default_factory=list, description="命中的别名或同义表达")
    evidence: str = Field(description="支持该实体的原文片段")
    confidence: float = Field(ge=0.0, le=1.0)


class ExtractedRelation(BaseModel):
    source: str = Field(description="关系起点实体名称")
    relation_type: RelationType
    target: str = Field(description="关系终点实体名称")
    evidence: str
    confidence: float = Field(ge=0.0, le=1.0)


class ExtractedFact(BaseModel):
    subject: str = Field(description="事实主语")
    predicate: PredicateType
    value: str | int | float | bool
    evidence: str
    confidence: float = Field(ge=0.0, le=1.0)


class ExtractionResult(BaseModel):
    entities: list[ExtractedEntity] = Field(default_factory=list)
    relations: list[ExtractedRelation] = Field(default_factory=list)
    facts: list[ExtractedFact] = Field(default_factory=list)
'''

    json_schema = {
        "title": "ExtractionResult",
        "type": "object",
        "properties": {
            "entities": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "name": {"type": "string"},
                        "entity_type": {"type": "string", "enum": entity_names},
                        "aliases": {"type": "array", "items": {"type": "string"}},
                        "evidence": {"type": "string"},
                        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                    },
                    "required": ["name", "entity_type", "evidence", "confidence"],
                },
            },
            "relations": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "source": {"type": "string"},
                        "relation_type": {"type": "string", "enum": relation_names},
                        "target": {"type": "string"},
                        "evidence": {"type": "string"},
                        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                    },
                    "required": ["source", "relation_type", "target", "evidence", "confidence"],
                },
            },
            "facts": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "subject": {"type": "string"},
                        "predicate": {"type": "string", "enum": attribute_names + relation_names},
                        "value": {
                            "oneOf": [
                                {"type": "string"},
                                {"type": "integer"},
                                {"type": "number"},
                                {"type": "boolean"},
                            ]
                        },
                        "evidence": {"type": "string"},
                        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                    },
                    "required": ["subject", "predicate", "value", "evidence", "confidence"],
                },
            },
        },
        "required": ["entities", "relations", "facts"],
    }

    prompt_hints = {
        "system_instruction": "你是情报本体抽取助手。只能输出符合给定 schema 的 JSON，不要补充 schema 外的实体、关系、属性。",
        "entity_types": extraction_schema["entity_types"],
        "relation_types": extraction_schema["relation_types"],
        "attribute_types": extraction_schema["attribute_types"],
        "attribute_specs": attribute_specs,
        "rules_note": "规则不在抽取阶段生成，只抽取可触发规则的实体、关系和事实。",
    }

    sample_llamaindex_usage = {
        "python": "\n".join(
            [
                "from llama_index.core.program import LLMTextCompletionProgram",
                "from llama_index.core.output_parsers import PydanticOutputParser",
                "from llama_index.llms.openai import OpenAI",
                "",
                "# 1. 将下面的 pydantic_code 保存并 import ExtractionResult",
                "# 2. 用 ontology workspace 生成的 prompt_hints 作为上下文",
                "program = LLMTextCompletionProgram.from_defaults(",
                "    output_parser=PydanticOutputParser(output_cls=ExtractionResult),",
                "    prompt_template_str='''根据给定本体抽取情报中的实体、关系与事实。\\n{ontology_context}\\n情报文本: {intel_text}''',",
                "    llm=OpenAI(model='gpt-4o-mini'),",
                ")",
                "",
                "result = program(ontology_context=prompt_hints, intel_text='敌方导弹旅进入发射阵位并向防空识别区机动。')",
            ]
        )
    }

    return {
        "purpose": "将本体抽取约束投影为 LlamaIndex 可用的 Structured Output schema",
        "pydantic_code": pydantic_code,
        "json_schema": json_schema,
        "prompt_hints": prompt_hints,
        "sample_llamaindex_usage": sample_llamaindex_usage,
    }


def build_workspace_payload(ontology, nodes: list[OntologyNode], rules: list[Rule]) -> tuple[dict, dict, dict]:
    node_groups = {node_type: _build_tree(nodes, node_type) for node_type in CATEGORY_LABELS}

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

    extraction_schema = _build_extraction_schema(nodes, rules)
    llamaindex_schema = _build_llamaindex_schema(nodes, extraction_schema)
    return export_json, extraction_schema, llamaindex_schema
