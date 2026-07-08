from datetime import datetime

from pydantic import BaseModel


class OntologyCreate(BaseModel):
    name: str
    domain: str
    description: str | None = None


class OntologyOut(OntologyCreate):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True
