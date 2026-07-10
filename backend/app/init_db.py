from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.engine import Engine


def _has_table(conn, table_name: str) -> bool:
    row = conn.execute(
        text("SELECT name FROM sqlite_master WHERE type='table' AND name=:table_name"),
        {"table_name": table_name},
    ).fetchone()
    return row is not None


def _columns(conn, table_name: str) -> set[str]:
    rows = conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
    return {row[1] for row in rows}


def _add_column_if_missing(conn, table_name: str, column_name: str, definition: str) -> None:
    columns = _columns(conn, table_name)
    if column_name in columns:
        return
    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {column_name} {definition}"))


def ensure_schema_compatibility(engine: Engine) -> None:
    if engine.dialect.name != "sqlite":
        return

    with engine.begin() as conn:
        if _has_table(conn, "intel_cases"):
            _add_column_if_missing(conn, "intel_cases", "name", "VARCHAR(200)")
            _add_column_if_missing(conn, "intel_cases", "updated_at", "DATETIME")
            conn.execute(text("UPDATE intel_cases SET updated_at = COALESCE(updated_at, created_at)"))
            conn.execute(
                text(
                    "UPDATE intel_cases "
                    "SET name = COALESCE(name, CASE WHEN length(trim(raw_text)) > 0 THEN substr(raw_text, 1, 24) ELSE '持续案例' END)"
                )
            )

        if _has_table(conn, "facts"):
            _add_column_if_missing(conn, "facts", "intel_event_id", "VARCHAR")
            _add_column_if_missing(conn, "facts", "fact_scope", "VARCHAR(50) DEFAULT 'event'")
            _add_column_if_missing(conn, "facts", "fact_role", "VARCHAR(50) DEFAULT 'input'")
            _add_column_if_missing(conn, "facts", "status", "VARCHAR(50) DEFAULT 'active'")
            _add_column_if_missing(conn, "facts", "updated_at", "DATETIME")
            conn.execute(text("UPDATE facts SET fact_scope = COALESCE(fact_scope, 'event')"))
            conn.execute(text("UPDATE facts SET fact_role = COALESCE(fact_role, 'legacy')"))
            conn.execute(text("UPDATE facts SET status = COALESCE(status, 'active')"))
            conn.execute(text("UPDATE facts SET updated_at = COALESCE(updated_at, created_at)"))

        if _has_table(conn, "action_runs"):
            _add_column_if_missing(conn, "action_runs", "intel_event_id", "VARCHAR")
