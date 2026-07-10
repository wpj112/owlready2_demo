from sqlalchemy.orm import Session

from app.actions.registry import ACTION_HANDLERS
from app.models import Action, ActionRun


def execute_actions(
    db: Session,
    ontology_id: str,
    intel_case_id: str,
    triggered_actions: list[str],
    all_facts: list[dict],
    intel_event_id: str | None = None,
) -> list[dict]:
    if not triggered_actions:
        return []

    actions = (
        db.query(Action)
        .filter(Action.ontology_id == ontology_id, Action.enabled == True)
        .all()
    )
    action_by_name = {action.name: action for action in actions}
    results: list[dict] = []

    for action_name in triggered_actions:
        action = action_by_name.get(action_name)
        if not action:
            results.append(
                {"action_name": action_name, "status": "missing", "output": {"message": "action not found"}}
            )
            continue

        handler = ACTION_HANDLERS.get(action.handler_name)
        if not handler:
            results.append(
                {"action_name": action.name, "status": "missing_handler", "output": {"message": "handler not found"}}
            )
            continue

        output = handler(action.config_json or {}, all_facts)
        status = output.get("status", "success")
        db.add(
            ActionRun(
                intel_case_id=intel_case_id,
                intel_event_id=intel_event_id,
                action_id=action.id,
                status=status,
                input_json={"facts_seen": len(all_facts)},
                output_json=output,
            )
        )
        results.append({"action_name": action.name, "status": status, "output": output})

    db.commit()
    return results
