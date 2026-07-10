import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, String, Float
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class CaseRelation(Base):
    __tablename__ = "case_relations"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    intel_case_id: Mapped[str] = mapped_column(String, ForeignKey("intel_cases.id", ondelete="CASCADE"), nullable=False)
    source_entity_id: Mapped[str] = mapped_column(String, ForeignKey("case_entities.id", ondelete="CASCADE"), nullable=False)
    relation_type: Mapped[str] = mapped_column(String(100), nullable=False)
    target_entity_id: Mapped[str] = mapped_column(String, ForeignKey("case_entities.id", ondelete="CASCADE"), nullable=False)
    properties_json: Mapped[dict] = mapped_column(JSON, default=dict)
    source: Mapped[str] = mapped_column(String(200), default="state")
    confidence: Mapped[float] = mapped_column(Float, default=1.0)
    status: Mapped[str] = mapped_column(String(50), default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
