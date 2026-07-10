import os
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DATABASE_URL = f"sqlite:///{DATA_DIR / 'ontology_demo.db'}"

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
DEFAULT_LLM_PROVIDER = os.getenv("LLM_PROVIDER", "openai")
DEFAULT_OPENAI_MODEL = os.getenv("OPENAI_MODEL", os.getenv("LLAMAINDEX_MODEL", "gpt-4o-mini"))
DEFAULT_OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:7b")
DEFAULT_OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://ollama:11434")
LLAMAINDEX_TEMPERATURE = float(os.getenv("LLAMAINDEX_TEMPERATURE", os.getenv("LLM_TEMPERATURE", "0")))
