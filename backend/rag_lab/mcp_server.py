import os

from mcp.server.fastmcp import FastMCP
from pydantic import Field
from typing import Annotated

from .contract import DEFAULT_TOP_K, Mode, Retrieval, TopK
from .document_metadata import SearchFilters
from .retrieval import retrieve

mcp = FastMCP("Elevate RAG", host=os.getenv("RAG_MCP_HOST", "127.0.0.1"), port=8026,
              stateless_http=True, json_response=True)


@mcp.tool(structured_output=True, annotations={"readOnlyHint": True})
def retrieve_evidence(
    query: Annotated[str, Field(min_length=1, max_length=2000)],
    mode: Mode,
    top_k: TopK = DEFAULT_TOP_K,
    filters: SearchFilters | None = None,
) -> Retrieval:
    """Recupera até top_k trechos por ranking (BM25, cosseno e RRF) e seleciona o contexto pelo modo ativo."""
    return Retrieval.model_validate(retrieve(query, mode, top_k, filters))


if __name__ == "__main__":
    mcp.run(transport="streamable-http")
