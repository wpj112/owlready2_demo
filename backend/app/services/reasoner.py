from __future__ import annotations

import logging
from dataclasses import dataclass


logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class FactRecord:
    subject: str
    predicate: str
    value: object
    source: str
    confidence: float = 1.0

    def as_dict(self) -> dict:
        return {
            "subject": self.subject,
            "predicate": self.predicate,
            "value": self.value,
            "source": self.source,
            "confidence": self.confidence,
        }


def _fact_brief(fact: FactRecord) -> str:
    return (
        f"{fact.subject}.{fact.predicate}={fact.value!r} "
        f"(source={fact.source}, confidence={fact.confidence})"
    )


def _condition_brief(condition: dict) -> str:
    return (
        f"{condition['subject']}.{condition['predicate']} "
        f"{condition['op']} {condition['value']!r}"
    )


def _matches_operator(actual: object, op: str, expected: object) -> bool:
    if op == "==":
        return actual == expected
    if op == "!=":
        return actual != expected
    if op == ">":
        return float(actual) > float(expected)
    if op == "<":
        return float(actual) < float(expected)
    if op == ">=":
        return float(actual) >= float(expected)
    if op == "<=":
        return float(actual) <= float(expected)
    if op == "contains":
        return str(expected) in str(actual)
    logger.warning("Unknown operator in rule condition: op=%s expected=%r actual=%r", op, expected, actual)
    return False


def _evaluate_condition(condition: dict, facts: list[FactRecord]) -> dict:
    logger.debug("Checking condition: %s", _condition_brief(condition))
    same_slot_candidates: list[FactRecord] = []

    for fact in facts:
        logger.debug("Comparing against fact: %s", _fact_brief(fact))
        if fact.subject != condition["subject"]:
            continue
        if fact.predicate != condition["predicate"]:
            continue
        same_slot_candidates.append(fact)
        if _matches_operator(fact.value, condition["op"], condition["value"]):
            logger.debug(
                "Condition matched: %s with fact %s",
                _condition_brief(condition),
                _fact_brief(fact),
            )
            return {
                "subject": condition["subject"],
                "predicate": condition["predicate"],
                "operator": condition["op"],
                "expected": condition["value"],
                "matched": True,
                "matched_fact": fact.as_dict(),
                "checked_facts": [candidate.as_dict() for candidate in same_slot_candidates],
            }
        logger.debug(
            "Fact matched subject/predicate but failed operator: condition=%s fact=%s",
            _condition_brief(condition),
            _fact_brief(fact),
        )

    logger.debug("Condition not matched: %s", _condition_brief(condition))
    return {
        "subject": condition["subject"],
        "predicate": condition["predicate"],
        "operator": condition["op"],
        "expected": condition["value"],
        "matched": False,
        "matched_fact": None,
        "checked_facts": [candidate.as_dict() for candidate in same_slot_candidates],
    }


def _rule_matches(rule_json: dict, facts: list[FactRecord], rule_name: str = "<anonymous>") -> tuple[bool, list[FactRecord], list[dict], str]:
    when = rule_json.get("when", {})
    all_conditions = when.get("all")
    any_conditions = when.get("any")

    if all_conditions is not None:
        logger.info("Evaluating rule(all): %s, conditions=%s", rule_name, len(all_conditions))
        matched_facts: list[FactRecord] = []
        evaluations: list[dict] = []
        for index, condition in enumerate(all_conditions, start=1):
            evaluation = _evaluate_condition(condition, facts)
            evaluations.append(evaluation)
            if not evaluation["matched"]:
                logger.info(
                    "Rule not matched: %s, failed condition %s/%s -> %s",
                    rule_name,
                    index,
                    len(all_conditions),
                    _condition_brief(condition),
                )
                return False, [], evaluations, "all"
            matched_fact = evaluation["matched_fact"]
            if matched_fact:
                matched_facts.append(FactRecord(**matched_fact))
        logger.info("Rule matched(all): %s", rule_name)
        return True, matched_facts, evaluations, "all"

    if any_conditions is not None:
        logger.info("Evaluating rule(any): %s, conditions=%s", rule_name, len(any_conditions))
        evaluations: list[dict] = []
        matched_facts: list[FactRecord] = []
        for index, condition in enumerate(any_conditions, start=1):
            evaluation = _evaluate_condition(condition, facts)
            evaluations.append(evaluation)
            if evaluation["matched"]:
                logger.info(
                    "Rule matched(any): %s, matched condition %s/%s -> %s",
                    rule_name,
                    index,
                    len(any_conditions),
                    _condition_brief(condition),
                )
                matched_fact = evaluation["matched_fact"]
                if matched_fact:
                    matched_facts.append(FactRecord(**matched_fact))
                return True, matched_facts, evaluations, "any"
        logger.info("Rule not matched(any): %s", rule_name)
        return False, [], evaluations, "any"

    logger.info("Rule has no supported when clause: %s", rule_name)
    return False, [], [], "unknown"


def _dedupe_facts(facts: list[FactRecord]) -> list[FactRecord]:
    seen: set[tuple] = set()
    unique: list[FactRecord] = []
    duplicate_count = 0
    for fact in facts:
        key = (fact.subject, fact.predicate, repr(fact.value), fact.source)
        if key in seen:
            duplicate_count += 1
            logger.debug("Dropping duplicate fact: %s", _fact_brief(fact))
            continue
        seen.add(key)
        unique.append(fact)
    if duplicate_count:
        logger.info("Deduplicated facts: removed=%s kept=%s", duplicate_count, len(unique))
    return unique


def run_reasoning(input_facts: list[dict], context_facts: list[dict], rules: list[object]) -> dict:
    logger.info(
        "Reasoning started: input_facts=%s context_facts=%s rules=%s",
        len(input_facts),
        len(context_facts),
        len(rules),
    )
    known_facts = [FactRecord(**fact) for fact in input_facts + context_facts]
    known_facts = _dedupe_facts(known_facts)
    logger.info("Initial known facts after dedupe: %s", len(known_facts))
    for fact in known_facts:
        logger.debug("Initial fact: %s", _fact_brief(fact))

    fired_rules: list[str] = []
    derived_facts: list[FactRecord] = []
    triggered_actions: list[str] = []
    rule_explanations: list[dict] = []
    iteration = 0

    while True:
        iteration += 1
        round_new: list[FactRecord] = []
        logger.info("Reasoning iteration %s started: known_facts=%s", iteration, len(known_facts))

        for rule in rules:
            rule_name = getattr(rule, "name", "<unnamed>")
            rule_json = rule.rule_json or {}
            logger.info("Checking rule: %s (enabled=%s)", rule_name, rule.enabled)
            if not rule.enabled:
                logger.info("Skipping disabled rule: %s", rule_name)
                continue

            matched, matched_conditions, condition_evaluations, match_mode = _rule_matches(rule_json, known_facts, rule_name)
            if not matched:
                continue

            local_new: list[FactRecord] = []
            for fact_def in rule_json.get("then", {}).get("derive_facts", []):
                fact = FactRecord(
                    subject=fact_def["subject"],
                    predicate=fact_def["predicate"],
                    value=fact_def["value"],
                    source=f"rule:{rule_name}",
                    confidence=1.0,
                )
                if fact in known_facts or fact in round_new:
                    logger.info("Derived fact already known, skipping: rule=%s fact=%s", rule_name, _fact_brief(fact))
                    continue
                logger.info("Derived new fact: rule=%s fact=%s", rule_name, _fact_brief(fact))
                round_new.append(fact)
                local_new.append(fact)

            new_actions = rule_json.get("then", {}).get("trigger_actions", [])
            if new_actions:
                logger.info("Rule produced actions: rule=%s actions=%s", rule_name, new_actions)

            if (local_new or new_actions) and rule_name not in fired_rules:
                fired_rules.append(rule_name)
                logger.info(
                    "Recording fired rule: %s matched_conditions=%s derived_facts=%s",
                    rule_name,
                    len(matched_conditions),
                    len(local_new),
                )
                rule_explanations.append(
                    {
                        "rule_name": rule_name,
                        "match_mode": match_mode,
                        "condition_evaluations": condition_evaluations,
                        "matched_conditions": [fact.as_dict() for fact in matched_conditions],
                        "derived_facts": [fact.as_dict() for fact in local_new],
                        "triggered_actions": list(new_actions),
                    }
                )
            for action_name in new_actions:
                if action_name not in triggered_actions:
                    logger.info("Triggering action: rule=%s action=%s", rule_name, action_name)
                    triggered_actions.append(action_name)
                else:
                    logger.info("Action already triggered, skipping duplicate: %s", action_name)

        if not round_new:
            logger.info("Reasoning iteration %s finished with no new facts, stopping", iteration)
            break

        logger.info("Reasoning iteration %s produced %s new facts", iteration, len(round_new))
        known_facts.extend(round_new)
        derived_facts.extend(round_new)

    summary = {}
    for fact in reversed(known_facts):
        if fact.subject == "系统" and fact.predicate == "threat_level":
            summary["threat_level"] = fact.value
            logger.info("Summary threat level resolved from fact: %s", _fact_brief(fact))
            break
    if "threat_level" not in summary:
        summary["threat_level"] = "unknown"
        logger.info("Summary threat level unresolved, defaulting to 'unknown'")

    logger.info(
        "Reasoning finished: total_known_facts=%s derived_facts=%s fired_rules=%s triggered_actions=%s summary=%s",
        len(known_facts),
        len(derived_facts),
        fired_rules,
        triggered_actions,
        summary,
    )

    return {
        "input_facts": [FactRecord(**fact) for fact in input_facts],
        "context_facts": [FactRecord(**fact) for fact in context_facts],
        "derived_facts": derived_facts,
        "fired_rules": fired_rules,
        "rule_explanations": rule_explanations,
        "triggered_actions": triggered_actions,
        "summary": summary,
        "all_facts": known_facts,
    }
