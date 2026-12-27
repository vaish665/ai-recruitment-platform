import logging
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from app.core.database import Base

logger = logging.getLogger("smartrecruit.schema")

# All parent primary-key columns referenced by foreign keys in this project
EXPECTED_ID_TYPE = "character varying"
TRACKED_PK_COLUMNS: list[tuple[str, str]] = [
    ("users", "id"),
    ("candidates", "id"),
    ("recruiters", "id"),
    ("job_sources", "id"),
    ("jobs", "id"),
    ("resumes", "id"),
    ("assessments", "id"),
    ("questions", "id"),
    ("applications", "id"),
]


def find_model_fk_mismatches() -> list[dict]:
    """Verify every ForeignKey column in SQLAlchemy metadata matches its target PK type."""
    mismatches: list[dict] = []
    for table in Base.metadata.sorted_tables:
        for fk in table.foreign_keys:
            src_col = fk.parent
            dst_col = fk.column
            src_type = repr(src_col.type)
            dst_type = repr(dst_col.type)
            if src_type != dst_type:
                mismatches.append({
                    "source": f"{table.name}.{src_col.name}",
                    "source_type": src_type,
                    "target": f"{dst_col.table.name}.{dst_col.name}",
                    "target_type": dst_type,
                })
    return mismatches


def inspect_postgres_id_mismatches(engine: Engine) -> list[dict]:
    """
    Read-only inspection of existing PostgreSQL tables.
    Never modifies, drops, or deletes any table or row.
    Detects PK/FK columns whose existing DB type differs from VARCHAR(36).
    """
    if engine.dialect.name != "postgresql":
        return []

    mismatches: list[dict] = []
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names(schema="public"))

    with engine.connect() as conn:
        for table_name, col_name in TRACKED_PK_COLUMNS:
            if table_name not in existing_tables:
                continue
            row = conn.execute(
                text(
                    """
                    SELECT data_type, character_maximum_length
                    FROM information_schema.columns
                    WHERE table_schema = 'public'
                      AND table_name = :table_name
                      AND column_name = :col_name
                    """
                ),
                {"table_name": table_name, "col_name": col_name},
            ).fetchone()
            if not row:
                continue
            data_type, max_len = row[0], row[1]
            if data_type not in (EXPECTED_ID_TYPE, "text") or (
                data_type == EXPECTED_ID_TYPE and max_len is not None and max_len < 36
            ):
                mismatches.append({
                    "table": table_name,
                    "column": col_name,
                    "actual_type": f"{data_type}({max_len})" if max_len else data_type,
                    "expected_type": "character varying(36)",
                })

    return mismatches


def ensure_schema_safely(engine: Engine) -> None:
    """
    Run read-only PostgreSQL ID compatibility check before create_all().
    Raises a clear, actionable RuntimeError (without corrupting or dropping data)
    when pre-existing Supabase tables use incompatible PK types such as BIGINT.
    """
    mismatches = inspect_postgres_id_mismatches(engine)
    if mismatches:
        lines = [
            "DATABASE SCHEMA TYPE MISMATCH DETECTED (no data was modified or dropped):",
            "Existing PostgreSQL tables use non-VARCHAR(36) ID columns that cannot match SQLAlchemy String(36) foreign keys:",
        ]
        for m in mismatches:
            lines.append(
                f"  - {m['table']}.{m['column']}: actual={m['actual_type']}, expected={m['expected_type']}"
            )
        lines.append(
            "Fix: Run backend/migrations/001_align_supabase_ids_to_varchar36.sql in your Supabase SQL Editor "
            "(preserves all existing rows using id::text), then redeploy/restart Railway."
        )
        message = "\n".join(lines)
        logger.error(message)
        raise RuntimeError(message)

    Base.metadata.create_all(bind=engine)
