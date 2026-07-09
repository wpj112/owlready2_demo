from sqlalchemy.orm import Session

from app.models import Action, Entity, Ontology, OntologyNode, Relation, Rule


def _get_or_create_entity(db: Session, ontology_id: str, name: str, type_name: str):
    entity = (
        db.query(Entity)
        .filter(Entity.ontology_id == ontology_id, Entity.name == name)
        .first()
    )
    if entity:
        return entity
    entity = Entity(ontology_id=ontology_id, name=name, type_name=type_name)
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return entity


def _get_or_create_node(
    db: Session,
    ontology_id: str,
    node_type: str,
    name: str,
    description: str | None = None,
    parent_id: str | None = None,
    config_json: dict | None = None,
):
    node = (
        db.query(OntologyNode)
        .filter(
            OntologyNode.ontology_id == ontology_id,
            OntologyNode.node_type == node_type,
            OntologyNode.name == name,
        )
        .first()
    )
    if node:
        node.description = description
        node.parent_id = parent_id
        node.config_json = config_json or {}
        db.commit()
        db.refresh(node)
        return node
    node = OntologyNode(
        ontology_id=ontology_id,
        parent_id=parent_id,
        node_type=node_type,
        name=name,
        description=description,
        config_json=config_json or {},
    )
    db.add(node)
    db.commit()
    db.refresh(node)
    return node


def _get_or_create_rule(db: Session, ontology_id: str, payload: dict):
    rule = db.query(Rule).filter(Rule.ontology_id == ontology_id, Rule.name == payload["name"]).first()
    if rule:
        for key, value in payload.items():
            setattr(rule, key, value)
        db.commit()
        db.refresh(rule)
        return rule
    rule = Rule(ontology_id=ontology_id, **payload)
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


def _get_or_create_action(db: Session, ontology_id: str, payload: dict):
    action = (
        db.query(Action)
        .filter(Action.ontology_id == ontology_id, Action.name == payload["name"])
        .first()
    )
    if action:
        for key, value in payload.items():
            setattr(action, key, value)
        db.commit()
        db.refresh(action)
        return action
    action = Action(ontology_id=ontology_id, **payload)
    db.add(action)
    db.commit()
    db.refresh(action)
    return action


def seed_demo_military(db: Session) -> str:
    ontology = db.query(Ontology).filter(Ontology.name == "军事推理演示本体").first()
    if not ontology:
        ontology = Ontology(name="军事推理演示本体", domain="军事", description="用于情报推理演示")
        db.add(ontology)
        db.commit()
        db.refresh(ontology)

    entities = {
        "敌方导弹旅": _get_or_create_entity(db, ontology.id, "敌方导弹旅", "Unit"),
        "中程弹道导弹": _get_or_create_entity(db, ontology.id, "中程弹道导弹", "Weapon"),
        "防空识别区": _get_or_create_entity(db, ontology.id, "防空识别区", "Concept"),
    }

    relation = (
        db.query(Relation)
        .filter(
            Relation.ontology_id == ontology.id,
            Relation.source_entity_id == entities["敌方导弹旅"].id,
            Relation.target_entity_id == entities["中程弹道导弹"].id,
            Relation.relation_type == "equip",
        )
        .first()
    )
    if not relation:
        db.add(
            Relation(
                ontology_id=ontology.id,
                source_entity_id=entities["敌方导弹旅"].id,
                relation_type="equip",
                target_entity_id=entities["中程弹道导弹"].id,
            )
        )
        db.commit()

    force_root = _get_or_create_node(
        db,
        ontology.id,
        "entity_type",
        "军事目标",
        description="军事情报分析中的目标抽象父类",
        config_json={"aliases": ["目标"], "patterns": [], "attributes": ["status"]},
    )
    brigade_node = _get_or_create_node(
        db,
        ontology.id,
        "entity_type",
        "导弹旅",
        description="具备导弹武器系统的作战单元",
        parent_id=force_root.id,
        config_json={
            "aliases": ["敌方导弹旅", "导弹旅"],
            "patterns": ["敌方导弹旅", "某导弹旅"],
            "attributes": ["status", "equip"],
        },
    )
    _get_or_create_node(
        db,
        ontology.id,
        "entity_type",
        "防空识别区",
        description="用于承载空情入侵次数等事实的区域概念",
        config_json={
            "aliases": ["防空识别区"],
            "patterns": ["防空识别区"],
            "attributes": ["incursion_count"],
        },
    )
    _get_or_create_node(
        db,
        ontology.id,
        "entity_type",
        "导弹类型",
        description="导弹武器类型抽象",
        parent_id=force_root.id,
        config_json={"aliases": ["中程弹道导弹"], "patterns": ["中程弹道导弹"], "attributes": []},
    )

    _get_or_create_node(
        db,
        ontology.id,
        "relation_type",
        "equip",
        description="表示作战单元装备某型武器",
        config_json={
            "aliases": ["装备", "携带"],
            "patterns": ["装备", "配备"],
            "source_type": "导弹旅",
            "target_type": "导弹类型",
        },
    )

    _get_or_create_node(
        db,
        ontology.id,
        "attribute_type",
        "status",
        description="目标当前状态",
        config_json={
            "aliases": ["状态"],
            "patterns": ["进入发射阵位", "机动中"],
            "value_type": "string",
            "allowed_values": ["进入发射阵位", "机动中", "一级战备"],
        },
    )
    _get_or_create_node(
        db,
        ontology.id,
        "attribute_type",
        "incursion_count",
        description="某区域在给定周期内的入侵次数",
        config_json={
            "aliases": ["入侵次数"],
            "patterns": ["(\\d+)次"],
            "value_type": "integer",
            "allowed_values": [],
        },
    )
    _get_or_create_node(
        db,
        ontology.id,
        "attribute_type",
        "threat_level",
        description="系统最终输出威胁等级",
        config_json={
            "aliases": ["威胁等级"],
            "patterns": [],
            "value_type": "string",
            "allowed_values": ["unknown", "high", "critical"],
        },
    )

    _get_or_create_node(
        db,
        ontology.id,
        "action_type",
        "启动反导防御",
        description="触发反导防御动作",
        config_json={"handler_hint": "activate_missile_defense", "params": {"mode": "mock", "level": "high"}},
    )
    _get_or_create_node(
        db,
        ontology.id,
        "action_type",
        "发布战备动员令",
        description="触发动员令动作",
        config_json={"handler_hint": "issue_mobilization_order", "params": {"mode": "mock", "level": "一级战备"}},
    )
    _get_or_create_node(
        db,
        ontology.id,
        "action_type",
        "通知指挥中心",
        description="触发通知动作",
        config_json={"handler_hint": "notify_command_center", "params": {"mode": "mock", "channel": "console"}},
    )

    rule_payloads = [
        {
            "name": "导弹威胁判定",
            "description": "敌方导弹旅进入发射阵位且具备中程弹道导弹时判定导弹威胁",
            "rule_text": "IF 敌方导弹旅.status == 进入发射阵位 AND 敌方导弹旅.equip == 中程弹道导弹 THEN 系统.missile_threat = true",
            "priority": 10,
            "enabled": True,
            "rule_json": {
                "scope": [brigade_node.name],
                "when": {
                    "all": [
                        {"subject": "敌方导弹旅", "predicate": "status", "op": "==", "value": "进入发射阵位"},
                        {"subject": "敌方导弹旅", "predicate": "equip", "op": "==", "value": "中程弹道导弹"},
                    ]
                },
                "then": {
                    "derive_facts": [
                        {"subject": "系统", "predicate": "missile_threat", "value": True},
                        {"subject": "系统", "predicate": "threat_level", "value": "high"},
                    ],
                    "trigger_actions": ["启动反导防御"],
                },
            },
        },
        {
            "name": "战备升级条件",
            "description": "入侵次数超过5次时升级战备",
            "rule_text": "IF 防空识别区.incursion_count > 5 THEN 系统.combat_readiness = 一级战备",
            "priority": 20,
            "enabled": True,
            "rule_json": {
                "scope": ["防空识别区"],
                "when": {
                    "all": [
                        {"subject": "防空识别区", "predicate": "incursion_count", "op": ">", "value": 5}
                    ]
                },
                "then": {
                    "derive_facts": [
                        {"subject": "系统", "predicate": "combat_readiness", "value": "一级战备"}
                    ],
                    "trigger_actions": ["发布战备动员令"],
                },
            },
        },
        {
            "name": "综合高威胁判定",
            "description": "导弹威胁叠加一级战备时提升为 critical",
            "rule_text": "IF 系统.missile_threat == true AND 系统.combat_readiness == 一级战备 THEN 系统.threat_level = critical",
            "priority": 30,
            "enabled": True,
            "rule_json": {
                "scope": ["系统"],
                "when": {
                    "all": [
                        {"subject": "系统", "predicate": "missile_threat", "op": "==", "value": True},
                        {"subject": "系统", "predicate": "combat_readiness", "op": "==", "value": "一级战备"},
                    ]
                },
                "then": {
                    "derive_facts": [
                        {"subject": "系统", "predicate": "threat_level", "value": "critical"}
                    ],
                    "trigger_actions": ["通知指挥中心"],
                },
            },
        },
    ]
    for payload in rule_payloads:
        _get_or_create_rule(db, ontology.id, payload)

    action_payloads = [
        {
            "name": "启动反导防御",
            "description": "触发反导防御 mock 动作",
            "handler_name": "activate_missile_defense",
            "config_json": {"mode": "mock", "level": "high"},
            "enabled": True,
        },
        {
            "name": "发布战备动员令",
            "description": "触发动员令 mock 动作",
            "handler_name": "issue_mobilization_order",
            "config_json": {"mode": "mock", "level": "一级战备"},
            "enabled": True,
        },
        {
            "name": "通知指挥中心",
            "description": "触发通知指挥中心 mock 动作",
            "handler_name": "notify_command_center",
            "config_json": {"mode": "mock", "channel": "console"},
            "enabled": True,
        },
    ]
    for payload in action_payloads:
        _get_or_create_action(db, ontology.id, payload)

    return ontology.id
