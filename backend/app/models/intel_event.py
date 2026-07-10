import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class IntelEvent(Base):
    __tablename__ = "intel_events"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    intel_case_id: Mapped[str] = mapped_column(String, ForeignKey("intel_cases.id", ondelete="CASCADE"))
    raw_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    extraction_mode: Mapped[str] = mapped_column(String(50), default="auto")
    extraction_json: Mapped[dict] = mapped_column(JSON, default=dict)
    summary_json: Mapped[dict] = mapped_column(JSON, default=dict)
    state_patch_json: Mapped[dict] = mapped_column(JSON, default=dict)
    result_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
