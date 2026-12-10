import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")
DB = Path(os.environ.get("RAG_DB", str(ROOT / ".runtime/lab.sqlite3")))
QDRANT_URL = os.environ.get("RAG_QDRANT_URL", "http://127.0.0.1:6335")
MCP_URL = os.environ.get("RAG_MCP_URL", "http://127.0.0.1:8026/mcp")
DOCLING_URL = os.environ.get("RAG_DOCLING_URL", "http://127.0.0.1:5001")
CHAT_MODEL = os.environ.get("RAG_CHAT_MODEL", "openai/gpt-4.1-mini")
EMBEDDING_MODEL = os.environ.get("RAG_EMBEDDING_MODEL", "qwen/qwen3-embedding-4b")
