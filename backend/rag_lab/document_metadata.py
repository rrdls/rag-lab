from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class DocumentMetadata(BaseModel):
    source_id: str | None = Field(None, max_length=120)
    country: Literal["BR", "PT"] | None = None
    revision: str | None = Field(None, max_length=80)
    valid_from: date | None = None
    valid_to: date | None = None

    @model_validator(mode="after")
    def dates_in_order(self):
        if self.valid_from and self.valid_to and self.valid_from > self.valid_to:
            raise ValueError("A data final precisa ser igual ou posterior à inicial.")
        return self


class SearchFilters(BaseModel):
    country: Literal["BR", "PT"] | None = None
    revision: str | None = Field(None, max_length=80)
    valid_on: date | None = None
