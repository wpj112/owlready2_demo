def activate_missile_defense(params: dict, facts: list[dict]) -> dict:
    return {
        "status": "success",
        "message": "已启动反导防御",
        "params": params,
        "facts_seen": len(facts),
    }


def issue_mobilization_order(params: dict, facts: list[dict]) -> dict:
    return {
        "status": "success",
        "message": "已发布战备动员令",
        "params": params,
        "facts_seen": len(facts),
    }


def notify_command_center(params: dict, facts: list[dict]) -> dict:
    return {
        "status": "success",
        "message": "已通知指挥中心",
        "params": params,
        "facts_seen": len(facts),
    }
