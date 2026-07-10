import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.init_db import ensure_schema_compatibility
from app.routers import actions, cases, entities, intel, llm_settings, ontologies, ontology_workspace, relations, rules, seed


logging.basicConfig(
    level=getattr(logging, os.getenv("LOG_LEVEL", "INFO").upper(), logging.INFO),
    format="%(asctime)s %(levelname)s [%(name)s] [%(filename)s:%(lineno)d %(funcName)s] %(message)s",
)

Base.metadata.create_all(bind=engine)
ensure_schema_compatibility(engine)

app = FastAPI(title="Ontology Demo API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ontologies.router)
app.include_router(ontology_workspace.router)
app.include_router(entities.router)
app.include_router(relations.router)
app.include_router(rules.router)
app.include_router(actions.router)
app.include_router(llm_settings.router)
app.include_router(cases.router)
app.include_router(intel.router)
app.include_router(seed.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
