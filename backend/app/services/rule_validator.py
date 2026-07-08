from __future__ import annotations

ALLOWED_OPS = {"==", "!=", ">", "<", ">=", "<=", "contains"}


class RuleValidationError(ValueError):
    pass


def _validate_condition(condition: dict, path: str) -> None:
    required = {"subject", "predicate", "op", "value"}
    missing = sorted(required - set(condition.keys()))
    if missing:
        raise RuleValidationError(f"{path} missing keys: {', '.join(missing)}")
    if condition["op"] not in ALLOWED_OPS:
        allowed = ", ".join(sorted(ALLOWED_OPS))
        raise RuleValidationError(f"{path}.op must be one of: {allowed}")
    if not str(condition["subject"]).strip():
        raise RuleValidationError(f"{path}.subject must not be empty")
    if not str(condition["predicate"]).strip():
        raise RuleValidationError(f"{path}.predicate must not be empty")


def _validate_derived_fact(fact: dict, path: str) -> None:
    required = {"subject", "predicate", "value"}
    missing = sorted(required - set(fact.keys()))
    if missing:
        raise RuleValidationError(f"{path} missing keys: {', '.join(missing)}")
    if not str(fact["subject"]).strip():
        raise RuleValidationError(f"{path}.subject must not be empty")
    if not str(fact["predicate"]).strip():
        raise RuleValidationError(f"{path}.predicate must not be empty")


def validate_rule_json(rule_json: dict) -> None:
    if not isinstance(rule_json, dict):
        raise RuleValidationError("rule_json must be an object")

    when = rule_json.get("when")
    then = rule_json.get("then")
    if not isinstance(when, dict):
        raise RuleValidationError("rule_json.when must be an object")
    if not isinstance(then, dict):
        raise RuleValidationError("rule_json.then must be an object")

    all_conditions = when.get("all")
    any_conditions = when.get("any")
    if all_conditions is None and any_conditions is None:
        raise RuleValidationError("rule_json.when must contain either 'all' or 'any'")
    if all_conditions is not None and any_conditions is not None:
        raise RuleValidationError("rule_json.when must contain only one of 'all' or 'any'")

    conditions = all_conditions if all_conditions is not None else any_conditions
    bucket = "all" if all_conditions is not None else "any"
    if not isinstance(conditions, list) or not conditions:
        raise RuleValidationError(f"rule_json.when.{bucket} must be a non-empty list")

    for index, condition in enumerate(conditions):
        if not isinstance(condition, dict):
            raise RuleValidationError(f"rule_json.when.{bucket}[{index}] must be an object")
        _validate_condition(condition, f"rule_json.when.{bucket}[{index}]")

    derive_facts = then.get("derive_facts", [])
    trigger_actions = then.get("trigger_actions", [])
    if not derive_facts and not trigger_actions:
        raise RuleValidationError("rule_json.then must contain derive_facts or trigger_actions")

    if derive_facts:
        if not isinstance(derive_facts, list):
            raise RuleValidationError("rule_json.then.derive_facts must be a list")
        for index, fact in enumerate(derive_facts):
            if not isinstance(fact, dict):
                raise RuleValidationError(f"rule_json.then.derive_facts[{index}] must be an object")
            _validate_derived_fact(fact, f"rule_json.then.derive_facts[{index}]")

    if trigger_actions:
        if not isinstance(trigger_actions, list):
            raise RuleValidationError("rule_json.then.trigger_actions must be a list")
        for index, action_name in enumerate(trigger_actions):
            if not str(action_name).strip():
                raise RuleValidationError(f"rule_json.then.trigger_actions[{index}] must not be empty")
