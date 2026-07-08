from app.actions.handlers import (
    activate_missile_defense,
    issue_mobilization_order,
    notify_command_center,
)


ACTION_HANDLERS = {
    "activate_missile_defense": activate_missile_defense,
    "issue_mobilization_order": issue_mobilization_order,
    "notify_command_center": notify_command_center,
}
