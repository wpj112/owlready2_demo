import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class ActionRun(Base):
    __tablename__ = "action_runs"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    intel_case_id: Mapped[str] = mapped_column(String, ForeignKey("intel_cases.id", ondelete="CASCADE"))
    intel_event_id: Mapped[str | None] = mapped_column(String, ForeignKey("intel_events.id", ondelete="CASCADE"), nullable=True)
    action_id: Mapped[str] = mapped_column(String, ForeignKey("actions.id", ondelete="CASCADE"))
    status: Mapped[str] = mapped_column(String(50), nullable=False)
    input_json: Mapped[dict] = mapped_column(JSON, default=dict)
    output_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
