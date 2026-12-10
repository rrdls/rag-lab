from typing import Annotated, Literal

from pydantic import BaseModel, Field

from .document_metadata import SearchFilters

Mode = Literal["lexical", "semantic", "hybrid"]
MODES = ("lexical", "semantic", "hybrid")
DEFAULT_TOP_K = 12
TopK = Annotated[int, Field(strict=True, ge=1, le=50)]


class Evidence(BaseModel):
    id: str
    score: float
    rank: int
    text: str
    source: str
    page: int | None = None
    pages: list[int] = Field(default_factory=list)
    section: str | None = None
    document_id: str | None = None
    has_original: bool = False
    metadata: dict[str, str | int] = Field(default_factory=dict)


class Retrieval(BaseModel):
    query: str
    version: str | None
    mode: Mode
    top_k: TopK = DEFAULT_TOP_K
    rankings: dict[Mode, list[Evidence]]
    states: dict[Mode, str]
    context: list[Evidence]
    filters: SearchFilters = Field(default_factory=SearchFilters)
