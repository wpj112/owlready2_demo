from sqlalchemy.orm import Session

from app.models import Action, Entity, Ontology, Relation, Rule


def seed_demo_military(db: Session) -> str:
    existing = db.query(Ontology).filter(Ontology.name == "军事推理演示本体").first()
    if existing:
        return existing.id

    ontology = Ontology(name="军事推理演示本体", domain="军事", description="用于情报推理演示")
    db.add(ontology)
    db.commit()
    db.refresh(ontology)

    entities = [
        Entity(ontology_id=ontology.id, name="敌方导弹旅", type_name="Unit"),
        Entity(ontology_id=ontology.id, name="中程弹道导弹", type_name="Weapon"),
        Entity(ontology_id=ontology.id, name="防空识别区", type_name="Concept"),
    ]
    for entity in entities:
        db.add(entity)
    db.commit()
    for entity in entities:
        db.refresh(entity)

    by_name = {entity.name: entity for entity in entities}
    db.add(
        Relation(
            ontology_id=ontology.id,
            source_entity_id=by_name["敌方导弹旅"].id,
            relation_type="equip",
            target_entity_id=by_name["中程弹道导弹"].id,
        )
    )

    db.add_all(
        [
            Rule(
                ontology_id=ontology.id,
                name="导弹威胁判定",
                description="敌方导弹旅进入发射阵位且具备中程弹道导弹时判定导弹威胁",
                rule_text="IF 敌方导弹旅.status == 进入发射阵位 AND 敌方导弹旅.equip == 中程弹道导弹 THEN 系统.missile_threat = true",
                priority=10,
                rule_json={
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
            ),
            Rule(
                ontology_id=ontology.id,
                name="战备升级条件",
                description="入侵次数超过5次时升级战备",
                rule_text="IF 防空识别区.incursion_count > 5 THEN 系统.combat_readiness = 一级战备",
                priority=20,
                rule_json={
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
            ),
            Rule(
                ontology_id=ontology.id,
                name="综合高威胁判定",
                description="导弹威胁叠加一级战备时提升为 critical",
                rule_text="IF 系统.missile_threat == true AND 系统.combat_readiness == 一级战备 THEN 系统.threat_level = critical",
                priority=30,
                rule_json={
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
            ),
        ]
    )

    db.add_all(
        [
            Action(
                ontology_id=ontology.id,
                name="启动反导防御",
                description="触发反导防御 mock 动作",
                handler_name="activate_missile_defense",
                config_json={"mode": "mock", "level": "high"},
            ),
            Action(
                ontology_id=ontology.id,
                name="发布战备动员令",
                description="触发动员令 mock 动作",
                handler_name="issue_mobilization_order",
                config_json={"mode": "mock", "level": "一级战备"},
            ),
            Action(
                ontology_id=ontology.id,
                name="通知指挥中心",
                description="触发通知指挥中心 mock 动作",
                handler_name="notify_command_center",
                config_json={"mode": "mock", "channel": "console"},
            ),
        ]
    )

    db.commit()
    return ontology.id
