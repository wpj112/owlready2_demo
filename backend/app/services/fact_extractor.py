import re


def extract_facts(raw_text: str) -> list[dict]:
    facts: list[dict] = []
    text = raw_text.strip()

    if "敌方导弹旅" in text:
        facts.append(
            {
                "subject": "敌方导弹旅",
                "predicate": "mentioned",
                "value": True,
                "source": "input",
                "confidence": 1.0,
            }
        )
    if "进入发射阵位" in text:
        facts.append(
            {
                "subject": "敌方导弹旅",
                "predicate": "status",
                "value": "进入发射阵位",
                "source": "input",
                "confidence": 0.95,
            }
        )

    match = re.search(r"防空识别区.*?(\d+)次", text)
    if match:
        facts.append(
            {
                "subject": "防空识别区",
                "predicate": "incursion_count",
                "value": int(match.group(1)),
                "source": "input",
                "confidence": 0.9,
            }
        )

    if "中程弹道导弹" in text:
        facts.append(
            {
                "subject": "敌方导弹旅",
                "predicate": "equip",
                "value": "中程弹道导弹",
                "source": "input",
                "confidence": 0.9,
            }
        )

    return facts
