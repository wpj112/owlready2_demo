# Ontology Demo

An isolated research demo for ontology building, intelligence fact extraction,
rule-based inference, and action execution.

## Architecture

- `backend/`: FastAPI + SQLAlchemy + SQLite
- `frontend/`: React + Vite + TypeScript
- Core chain: `intel text -> facts -> context facts -> rules -> derived facts -> actions`
- Orchestration: `docker-compose.yml`

## Quick start with Docker Compose

```bash
cd /home/bjax/docker_servers/Owlready2_demo
docker compose up --build
```

Services:

- Frontend: `http://127.0.0.1:25174`
- Backend: `http://127.0.0.1:28100`

## Backend

### Local setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 28100
```

The API starts at `http://127.0.0.1:28100`.

### Seed demo ontology

```bash
curl -X POST http://127.0.0.1:28100/api/seed/demo-military
```

### Run an analysis

```bash
curl -X POST http://127.0.0.1:28100/api/ontologies/<ontology_id>/analyze \
  -H "Content-Type: application/json" \
  -d '{"raw_text":"敌方导弹旅进入发射阵位，防空识别区连续6次被侵入。"}'
```

## Frontend

### Local setup

```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0 --port 25174
```

The UI starts at `http://127.0.0.1:25174`.

## Rule format

Rules are stored as `rule_json`.

```json
{
  "when": {
    "all": [
      {"subject": "敌方导弹旅", "predicate": "status", "op": "==", "value": "进入发射阵位"},
      {"subject": "敌方导弹旅", "predicate": "equip", "op": "==", "value": "中程弹道导弹"}
    ]
  },
  "then": {
    "derive_facts": [
      {"subject": "系统", "predicate": "missile_threat", "value": true},
      {"subject": "系统", "predicate": "threat_level", "value": "high"}
    ],
    "trigger_actions": ["启动反导防御"]
  }
}
```

## Current scope

- Create and browse ontologies, entities, relations, rules, and actions
- Seed a ready-to-run military ontology demo
- Analyze one intel input through fact extraction, context expansion, forward chaining, and mock action execution
- Visualize ontology graph and reasoning output in the frontend

## Next steps

- Add rule editor validation
- Add optional Neo4j context expansion
- Add optional Owlready2 compatibility layer
