from __future__ import annotations

import logging
import os
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field, create_model
from sqlalchemy.orm import Session

from app.models import Ontology, OntologyNode, Rule
from app.services.llm_settings import resolve_runtime_llm_settings
from app.services.ontology_workspace import build_workspace_payload


logger = logging.getLogger(__name__)


class LlamaIndexExtractionError(RuntimeError):
    pass


class ExtractionUnavailableError(LlamaIndexExtractionError):
    pass


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError:
        logger.warning("Invalid float env var: %s=%r, using default=%s", name, raw, default)
        return default


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        logger.warning("Invalid int env var: %s=%r, using default=%s", name, raw, default)
        return default


def _make_enum(name: str, values: list[str]) -> type[Enum]:
    sanitized = {f"ITEM_{index}": value for index, value in enumerate(values, start=1)}
    return Enum(name, sanitized, type=str)


def _build_result_model(llamaindex_schema: dict) -> type[BaseModel]:
    entity_names = [item["name"] for item in llamaindex_schema["prompt_hints"]["entity_types"]]
    relation_names = [item["name"] for item in llamaindex_schema["prompt_hints"]["relation_types"]]
    predicate_names = list(dict.fromkeys(llamaindex_schema["json_schema"]["properties"]["facts"]["items"]["properties"]["predicate"]["enum"]))

    EntityTypeEnum = _make_enum("EntityTypeEnum", entity_names or ["unknown_entity"])
    RelationTypeEnum = _make_enum("RelationTypeEnum", relation_names or ["unknown_relation"])
    PredicateTypeEnum = _make_enum("PredicateTypeEnum", predicate_names or ["unknown_predicate"])

    ExtractedEntity = create_model(
        "ExtractedEntity",
        name=(str, Field(description="文本中识别到的实体名称", max_length=80)),
        entity_type=(EntityTypeEnum, Field(description="实体类型，必须来自本体定义")),
        aliases=(list[str], Field(default_factory=list, max_length=3, description="命中的别名或同义表达，最多3个，不要扩展生成")),
        evidence=(str, Field(description="支持该实体的原文片段，尽量短", max_length=200)),
        confidence=(float, Field(ge=0.0, le=1.0)),
    )
    ExtractedRelation = create_model(
        "ExtractedRelation",
        source=(str, Field(description="关系起点实体名称", max_length=80)),
        relation_type=(RelationTypeEnum, Field(description="关系类型，必须来自本体定义")),
        target=(str, Field(description="关系终点实体名称", max_length=80)),
        evidence=(str, Field(description="支持该关系的原文片段，尽量短", max_length=200)),
        confidence=(float, Field(ge=0.0, le=1.0)),
    )
    ExtractedFact = create_model(
        "ExtractedFact",
        subject=(str, Field(description="事实主语", max_length=80)),
        predicate=(PredicateTypeEnum, Field(description="事实谓词，必须来自本体定义")),
        value=(str | int | float | bool, Field(description="事实值")),
        evidence=(str, Field(description="支持该事实的原文片段，尽量短", max_length=200)),
        confidence=(float, Field(ge=0.0, le=1.0)),
    )
    ExtractionResult = create_model(
        "ExtractionResult",
        entities=(list[ExtractedEntity], Field(default_factory=list, max_length=20)),
        relations=(list[ExtractedRelation], Field(default_factory=list, max_length=30)),
        facts=(list[ExtractedFact], Field(default_factory=list, max_length=40)),
    )
    return ExtractionResult


def _dedupe_facts(facts: list[dict]) -> list[dict]:
    seen: set[tuple[str, str, str, str]] = set()
    unique: list[dict] = []
    for fact in facts:
        key = (
            str(fact["subject"]),
            str(fact["predicate"]),
            repr(fact["value"]),
            str(fact.get("source", "input")),
        )
        if key in seen:
            continue
        seen.add(key)
        unique.append(fact)
    return unique


def _result_to_facts(result: BaseModel) -> list[dict]:
    payload = result.model_dump(mode="json")
    facts: list[dict] = []

    for entity in payload.get("entities", []):
        facts.append(
            {
                "subject": entity["name"],
                "predicate": "mentioned",
                "value": True,
                "source": "llamaindex:entity",
                "confidence": entity["confidence"],
            }
        )
        facts.append(
            {
                "subject": entity["name"],
                "predicate": "entity_type",
                "value": entity["entity_type"],
                "source": "llamaindex:entity",
                "confidence": entity["confidence"],
            }
        )

    for relation in payload.get("relations", []):
        facts.append(
            {
                "subject": relation["source"],
                "predicate": relation["relation_type"],
                "value": relation["target"],
                "source": "llamaindex:relation",
                "confidence": relation["confidence"],
            }
        )

    for fact in payload.get("facts", []):
        facts.append(
            {
                "subject": fact["subject"],
                "predicate": fact["predicate"],
                "value": fact["value"],
                "source": "llamaindex:fact",
                "confidence": fact["confidence"],
            }
        )

    return _dedupe_facts(facts)


def _build_prompt(ontology: Ontology, llamaindex_schema: dict, raw_text: str) -> str:
    return (
        "你是一个情报本体抽取助手。\n"
        "任务：从输入情报中抽取实体、关系与事实，并严格遵守给定本体约束。\n"
        "要求：\n"
        "1. 只能输出 schema 中允许的实体类型、关系类型、属性。\n"
        "2. 不要创造文本中不存在的实体实例名称。\n"
        "3. 如果无法确定，不要猜测。\n"
        "4. 规则不需要抽取，只抽取能驱动规则的事实。\n"
        "5. aliases 最多给出3个原文中出现过的别名，不要扩展同义词、编号变体或猜测名称。\n"
        "6. evidence 只截取最短原文证据，不要解释推理过程。\n\n"
        f"本体名称: {ontology.name}\n"
        f"本体说明: {ontology.description or ontology.domain}\n"
        f"结构化约束: {llamaindex_schema['prompt_hints']}\n\n"
        f"情报文本:\n{raw_text}\n"
    )


def _ollama_runtime_options(runtime_settings: dict) -> dict:
    request_timeout = _env_float("OLLAMA_REQUEST_TIMEOUT", 300.0)
    num_predict = _env_int("OLLAMA_NUM_PREDICT", 4096)
    context_window = _env_int("OLLAMA_CONTEXT_WINDOW", 4096)
    keep_alive = os.getenv("OLLAMA_KEEP_ALIVE", "10m")
    logger.info(
        "Ollama runtime options: model=%s base_url=%s timeout=%s num_predict=%s context_window=%s keep_alive=%s",
        runtime_settings["model"],
        runtime_settings["base_url"],
        request_timeout,
        num_predict,
        context_window,
        keep_alive,
    )
    return {
        "request_timeout": request_timeout,
        "num_predict": num_predict,
        "context_window": context_window,
        "keep_alive": keep_alive,
    }


def _complete_ollama_structured(runtime_settings: dict, result_model: type[BaseModel], prompt: str) -> BaseModel:
    try:
        from ollama import Client
    except Exception as exc:  # pragma: no cover
        raise ExtractionUnavailableError("Ollama Python 客户端依赖未安装") from exc

    options = _ollama_runtime_options(runtime_settings)
    client = Client(host=runtime_settings["base_url"], timeout=options["request_timeout"])
    response = client.chat(
        model=runtime_settings["model"],
        messages=[{"role": "user", "content": prompt}],
        stream=False,
        think=False,
        format=result_model.model_json_schema(),
        options={
            "temperature": runtime_settings["temperature"],
            "num_ctx": options["context_window"],
            "num_predict": options["num_predict"],
        },
        keep_alive=options["keep_alive"],
    )
    raw = dict(response)
    message = raw.get("message") or {}
    content = message.get("content") or ""
    if not content.strip():
        raise LlamaIndexExtractionError(f"Ollama 返回了空结构化内容: {raw}")
    return result_model.model_validate_json(content)


def _build_llm(runtime_settings: dict):
    provider = runtime_settings["provider"]

    if provider == "openai":
        api_key = runtime_settings.get("api_key", "")
        if not api_key:
            raise ExtractionUnavailableError("当前选择的是 OpenAI，但未配置 OPENAI_API_KEY")
        try:
            from llama_index.llms.openai import OpenAI
        except Exception as exc:  # pragma: no cover
            raise ExtractionUnavailableError("LlamaIndex OpenAI 集成依赖未安装") from exc
        return OpenAI(
            model=runtime_settings["model"],
            api_key=api_key,
            temperature=runtime_settings["temperature"],
        )

    if provider == "ollama":
        try:
            from llama_index.llms.ollama import Ollama
        except Exception as exc:  # pragma: no cover
            raise ExtractionUnavailableError("LlamaIndex Ollama 集成依赖未安装") from exc
        options = _ollama_runtime_options(runtime_settings)
        return Ollama(
            model=runtime_settings["model"],
            base_url=runtime_settings["base_url"],
            temperature=runtime_settings["temperature"],
            request_timeout=options["request_timeout"],
            context_window=options["context_window"],
            keep_alive=options["keep_alive"],
            additional_kwargs={"num_predict": options["num_predict"]},
        )

    raise ExtractionUnavailableError(f"不支持的模型提供方: {provider}")


def extract_facts_with_llamaindex(db: Session, ontology_id: str, raw_text: str) -> dict:
    ontology = db.query(Ontology).filter(Ontology.id == ontology_id).first()
    if not ontology:
        raise LlamaIndexExtractionError("Ontology not found")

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
    _, _, llamaindex_schema = build_workspace_payload(ontology, nodes, rules)
    result_model = _build_result_model(llamaindex_schema)
    prompt = _build_prompt(ontology, llamaindex_schema, raw_text)
    runtime_settings = resolve_runtime_llm_settings(db)

    logger.info(
        "LlamaIndex extraction started: ontology_id=%s provider=%s model=%s raw_text_length=%s",
        ontology_id,
        runtime_settings["provider"],
        runtime_settings["model"],
        len(raw_text or ""),
    )

    try:
        if runtime_settings["provider"] == "ollama":
            result = _complete_ollama_structured(runtime_settings, result_model, prompt)
        else:
            llm = _build_llm(runtime_settings)
            result = llm.as_structured_llm(result_model).complete(prompt).raw
    except ExtractionUnavailableError:
        raise
    except Exception as exc:
        logger.exception("Structured extraction failed")
        raise LlamaIndexExtractionError(f"LlamaIndex 抽取失败: {exc}") from exc

    payload = result.model_dump(mode="json")
    facts = _result_to_facts(result)
    logger.info(
        "LlamaIndex extraction finished: provider=%s model=%s facts=%s entities=%s relations=%s",
        runtime_settings["provider"],
        runtime_settings["model"],
        len(facts),
        len(payload.get("entities", [])),
        len(payload.get("relations", [])),
    )
    return {
        "facts": facts,
        "raw_result": payload,
        "model": runtime_settings["model"],
        "provider": f"llamaindex-{runtime_settings['provider']}",
    }
