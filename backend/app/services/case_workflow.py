from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models import Fact, IntelCase, IntelEvent, Ontology, Rule
from app.services.action_executor import execute_actions
from app.services.case_state_indexer import sync_case_state_index
from app.services.context_builder import build_context_facts
from app.services.fact_extractor import extract_facts
from app.services.graph_builder import SYSTEM_SUBJECT
from app.services.llamaindex_extractor import (
    ExtractionUnavailableError,
    LlamaIndexExtractionError,
    extract_facts_with_llamaindex,
)
from app.services.predicate_kind import load_relation_predicate_names
from app.services.reasoner import run_reasoning


KEY_LABELS = {
    "threat_level": "威胁等级",
    "alarm": "系统告警",
    "need_additional_radar": "需要新增雷达",
    "total_tracking_capacity": "总跟踪容量",
    "locked_target_count": "已锁定目标数",
    "incoming_target_count": "来袭目标数",
    "capacity_gap": "容量缺口",
}


def _serialize_fact(fact: Fact) -> dict:
    return {
        "subject": fact.subject,
        "predicate": fact.predicate,
        "value": fact.value_json,
        "source": fact.source,
        "confidence": fact.confidence,
    }


def _fact_key(fact: dict, relation_predicates: set[str]) -> tuple:
    subject = str(fact["subject"])
    predicate = str(fact["predicate"])
    if predicate in relation_predicates:
        # Relation-typed facts: value participates in the key so multiple
        # edges from the same subject+predicate can coexist as distinct
        # state facts (e.g. "雷达1 tracks 目标1" and "雷达1 tracks 目标2").
        return (subject, predicate, str(fact["value"]))
    # Attribute-typed facts: single-valued, later writes overwrite earlier ones.
    return (subject, predicate)


def _dedupe_state_facts(facts: list[dict], relation_predicates: set[str]) -> list[dict]:
    latest: dict[tuple, dict] = {}
    for fact in facts:
        latest[_fact_key(fact, relation_predicates)] = fact
    return list(latest.values())


def _build_state_patch(previous_state: list[dict], next_state: list[dict], relation_predicates: set[str]) -> dict:
    prev_map = {_fact_key(fact, relation_predicates): fact for fact in previous_state}
    next_map = {_fact_key(fact, relation_predicates): fact for fact in next_state}

    added = [next_map[key] for key in next_map.keys() - prev_map.keys()]
    updated = []
    removed = [prev_map[key] for key in prev_map.keys() - next_map.keys()]

    for key in next_map.keys() & prev_map.keys():
        before = prev_map[key]
        after = next_map[key]
        if before["value"] != after["value"] or before["source"] != after["source"]:
            updated.append({"before": before, "after": after})

    return {"added": added, "updated": updated, "removed": removed}


def _build_case_metrics(current_state: list[dict], event_count: int) -> list[dict]:
    metrics: list[dict] = [
        {"key": "event_count", "label": "事件数", "value": str(event_count)},
        {"key": "state_fact_count", "label": "当前状态事实", "value": str(len(current_state))},
    ]

    seen_predicates: set[str] = set()
    for fact in current_state:
        predicate = str(fact["predicate"])
        if predicate in seen_predicates:
            continue
        if predicate in KEY_LABELS:
            metrics.append(
                {
                    "key": predicate,
                    "label": KEY_LABELS[predicate],
                    "value": str(fact["value"]),
                }
            )
            seen_predicates.add(predicate)

    if not seen_predicates:
        metrics.append({"key": "summary", "label": "当前摘要", "value": "等待更多情报"})
    return metrics


def _extract_input_facts(db: Session, ontology_id: str, raw_text: str, facts: list[dict], extraction_mode: str) -> tuple[list[dict], dict]:
    extraction_info = {
        "mode": "manual" if facts else extraction_mode,
        "provider": "manual-input" if facts else "rule-based",
        "model": None,
        "fallback_used": False,
        "raw_result": None,
        "error": None,
    }

    if facts:
        return facts, extraction_info

    if extraction_mode in {"auto", "llamaindex"}:
        try:
            extraction_result = extract_facts_with_llamaindex(db, ontology_id, raw_text)
            extraction_info = {
                "mode": "llamaindex",
                "provider": extraction_result["provider"],
                "model": extraction_result["model"],
                "fallback_used": False,
                "raw_result": extraction_result["raw_result"],
                "error": None,
            }
            return extraction_result["facts"], extraction_info
        except ExtractionUnavailableError as exc:
            if extraction_mode == "llamaindex":
                raise
            return extract_facts(raw_text), {
                "mode": "rule_based",
                "provider": "rule-based-fallback",
                "model": None,
                "fallback_used": True,
                "raw_result": None,
                "error": str(exc),
            }
        except LlamaIndexExtractionError as exc:
            if extraction_mode == "llamaindex":
                raise
            return extract_facts(raw_text), {
                "mode": "rule_based",
                "provider": "rule-based-fallback",
                "model": None,
                "fallback_used": True,
                "raw_result": None,
                "error": str(exc),
            }

    return extract_facts(raw_text), {
        "mode": "rule_based",
        "provider": "rule-based",
        "model": None,
        "fallback_used": False,
        "raw_result": None,
        "error": None,
    }


def _complete_case_relation_facts(input_facts: list[dict], previous_state: list[dict]) -> list[dict]:
    """Use the current case state to fill obvious relation gaps.

    LLM extraction sees the new text only. In a continuous case, later intel may
    say "needs radar tracking" without repeating "Radar-1". If the case state
    already has a single radar, we can safely bind the new target to that radar
    as a case-local relation fact.
    """
    completed = list(input_facts)
    all_facts = previous_state + input_facts

    radar_names = sorted(
        {
            str(fact["subject"])
            for fact in all_facts
            if str(fact.get("predicate")) == "entity_type" and fact.get("value") == "雷达"
        }
    )
    if len(radar_names) != 1:
        return completed

    radar_name = radar_names[0]
    existing_edges = {
        (str(fact["subject"]), str(fact["predicate"]), str(fact.get("value")))
        for fact in all_facts
        if isinstance(fact.get("value"), str)
    }
    tracking_targets = sorted(
        {
            str(fact["subject"])
            for fact in input_facts
            if str(fact.get("predicate")) == "requires_tracking" and fact.get("value") is True
        }
    )

    for target_name in tracking_targets:
        key = (radar_name, "tracks", target_name)
        if key in existing_edges:
            continue
        completed.append(
            {
                "subject": radar_name,
                "predicate": "tracks",
                "value": target_name,
                "source": "case-context:relation_completion",
                "confidence": 0.85,
            }
        )
    return completed



def _promote_case_context_relations(
    context_facts: list[dict],
    candidate_state: list[dict],
    relation_predicates: set[str],
) -> list[dict]:
    """Promote safe ontology context edges into the case state.

    Ontology context can contain useful instance relations such as
    "系统 has_component 雷达1". We only persist those edges when both
    endpoints are already present in this case, otherwise the case graph would
    be polluted by unrelated global ontology instances.
    """
    known_entities = {
        str(fact["subject"])
        for fact in candidate_state
        if fact.get("subject") and str(fact.get("subject")) != SYSTEM_SUBJECT
    }
    for fact in candidate_state:
        if str(fact.get("predicate")) in {"entity_type", "type", "类型"} and isinstance(fact.get("value"), str):
            known_entities.add(str(fact["subject"]))

    existing_edges = {
        (str(fact["subject"]), str(fact["predicate"]), str(fact.get("value")))
        for fact in candidate_state
        if str(fact.get("predicate")) in relation_predicates and isinstance(fact.get("value"), str)
    }

    promoted: list[dict] = []
    for fact in context_facts:
        subject = str(fact.get("subject"))
        predicate = str(fact.get("predicate"))
        value = fact.get("value")
        if predicate not in relation_predicates or not isinstance(value, str):
            continue
        target = str(value)
        key = (subject, predicate, target)
        if subject not in known_entities or target not in known_entities or key in existing_edges:
            continue
        promoted.append(
            {
                "subject": subject,
                "predicate": predicate,
                "value": target,
                "source": "case-context:ontology_relation",
                "confidence": min(float(fact.get("confidence", 1.0) or 1.0), 0.95),
            }
        )
        existing_edges.add(key)
    return promoted

def load_current_state(db: Session, case_id: str) -> list[dict]:
    facts = (
        db.query(Fact)
        .filter(Fact.intel_case_id == case_id, Fact.fact_scope == "state", Fact.status == "active")
        .order_by(Fact.created_at.asc())
        .all()
    )
    return [_serialize_fact(fact) for fact in facts]


def _persist_event_facts(db: Session, case_id: str, event_id: str, role: str, facts: list[dict]) -> None:
    now = datetime.now(timezone.utc)
    for fact in facts:
        db.add(
            Fact(
                intel_case_id=case_id,
                intel_event_id=event_id,
                subject=fact["subject"],
                predicate=fact["predicate"],
                value_json=fact["value"],
                source=fact["source"],
                confidence=fact.get("confidence", 1.0),
                fact_scope="event",
                fact_role=role,
                status="active",
                created_at=now,
                updated_at=now,
            )
        )


def _replace_current_state(db: Session, case_id: str, event_id: str, next_state: list[dict]) -> None:
    now = datetime.now(timezone.utc)
    active_rows = (
        db.query(Fact)
        .filter(Fact.intel_case_id == case_id, Fact.fact_scope == "state", Fact.status == "active")
        .all()
    )
    for row in active_rows:
        row.status = "superseded"
        row.updated_at = now

    for fact in next_state:
        db.add(
            Fact(
                intel_case_id=case_id,
                intel_event_id=event_id,
                subject=fact["subject"],
                predicate=fact["predicate"],
                value_json=fact["value"],
                source=fact["source"],
                confidence=fact.get("confidence", 1.0),
                fact_scope="state",
                fact_role="state",
                status="active",
                created_at=now,
                updated_at=now,
            )
        )


def _load_rules(db: Session, ontology_id: str) -> list[Rule]:
    return (
        db.query(Rule)
        .filter(Rule.ontology_id == ontology_id, Rule.enabled == True)
        .order_by(Rule.priority.asc(), Rule.created_at.asc())
        .all()
    )


def append_event_analysis(
    db: Session,
    intel_case: IntelCase,
    *,
    raw_text: str,
    facts: list[dict],
    extraction_mode: str,
) -> dict:
    ontology = db.query(Ontology).filter(Ontology.id == intel_case.ontology_id).first()
    if not ontology:
        raise ValueError("Ontology not found")

    input_facts, extraction_info = _extract_input_facts(db, intel_case.ontology_id, raw_text, facts, extraction_mode)

    event = IntelEvent(
        intel_case_id=intel_case.id,
        raw_text=raw_text or "",
        extraction_mode=extraction_info["mode"],
        extraction_json=extraction_info,
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    previous_state = load_current_state(db, intel_case.id)
    relation_predicates = load_relation_predicate_names(db, intel_case.ontology_id)

    input_facts = _complete_case_relation_facts(input_facts, previous_state)
    ontology_context_facts = build_context_facts(db, intel_case.ontology_id, input_facts)
    merged_context = previous_state + ontology_context_facts
    rules = _load_rules(db, intel_case.ontology_id)
    result = run_reasoning(input_facts, merged_context, rules)

    input_dicts = [fact.as_dict() for fact in result["input_facts"]]
    context_dicts = [fact.as_dict() for fact in result["context_facts"]]
    derived_dicts = [fact.as_dict() for fact in result["derived_facts"]]
    promoted_context_dicts = _promote_case_context_relations(
        context_dicts,
        previous_state + input_dicts + derived_dicts,
        relation_predicates,
    )
    # Context facts are background knowledge for rule matching only. Only safe
    # relation facts whose endpoints already exist in this case are promoted.
    next_state = _dedupe_state_facts(
        previous_state + input_dicts + derived_dicts + promoted_context_dicts, relation_predicates
    )
    state_patch = _build_state_patch(previous_state, next_state, relation_predicates)

    _persist_event_facts(db, intel_case.id, event.id, "input", input_dicts)
    _persist_event_facts(db, intel_case.id, event.id, "context", context_dicts)
    _persist_event_facts(db, intel_case.id, event.id, "derived", derived_dicts + promoted_context_dicts)
    _replace_current_state(db, intel_case.id, event.id, next_state)
    sync_case_state_index(
        db,
        case_id=intel_case.id,
        ontology_id=intel_case.ontology_id,
        current_state=next_state,
        relation_predicates=relation_predicates,
    )
    db.commit()

    action_runs = execute_actions(
        db,
        intel_case.ontology_id,
        intel_case.id,
        result["triggered_actions"],
        [fact.as_dict() for fact in result["all_facts"]],
        intel_event_id=event.id,
    )

    intel_case.raw_text = raw_text or intel_case.raw_text
    intel_case.status = "running"
    intel_case.summary_json = result["summary"]
    intel_case.updated_at = datetime.now(timezone.utc)
    db.add(intel_case)

    event.summary_json = result["summary"]
    event.state_patch_json = state_patch
    event.result_json = {
        "input_facts": input_dicts,
        "context_facts": context_dicts,
        "derived_facts": derived_dicts + promoted_context_dicts,
        "fired_rules": result["fired_rules"],
        "rule_explanations": result["rule_explanations"],
        "triggered_actions": result["triggered_actions"],
        "action_runs": action_runs,
        "summary": result["summary"],
    }
    db.add(event)
    db.commit()
    db.refresh(event)

    event_count = db.query(IntelEvent).filter(IntelEvent.intel_case_id == intel_case.id).count()
    current_state = load_current_state(db, intel_case.id)
    metrics = _build_case_metrics(current_state, event_count)

    event_payload = {
        "id": event.id,
        "raw_text": event.raw_text,
        "extraction_mode": event.extraction_mode,
        "extraction": extraction_info,
        "input_facts": input_dicts,
        "context_facts": context_dicts,
        "derived_facts": derived_dicts + promoted_context_dicts,
        "fired_rules": result["fired_rules"],
        "rule_explanations": result["rule_explanations"],
        "triggered_actions": result["triggered_actions"],
        "action_runs": action_runs,
        "state_patch": state_patch,
        "summary": result["summary"],
        "created_at": event.created_at,
    }

    return {
        "case_id": intel_case.id,
        "event": event_payload,
        "current_state": current_state,
        "metrics": metrics,
        "summary": result["summary"],
    }
