-- ============================================================================
-- Safe Non-Destructive Supabase PostgreSQL Migration
-- Purpose: Align pre-existing BIGINT / INTEGER / UUID ID & FK columns to
--          VARCHAR(36) so they match SmartRecruit AI SQLAlchemy models.
-- Safety:
--   - NEVER drops any table.
--   - NEVER deletes any user or candidate row.
--   - Preserves existing ID values losslessly via USING col::text.
--   - Runs inside a transaction (rolls back automatically if any error occurs).
--   - Take a Supabase backup/snapshot before running on production data.
-- ============================================================================

-- STEP 1 (READ-ONLY): Run this query FIRST to inspect current column types.
SELECT
    table_name,
    column_name,
    data_type,
    character_maximum_length,
    is_identity,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
      'users', 'candidates', 'recruiters', 'job_sources', 'jobs',
      'saved_jobs', 'applications', 'resumes', 'extracted_skills',
      'assessments', 'questions', 'answers', 'interviews',
      'coding_results', 'scorecards', 'learning_roadmaps',
      'notifications', 'interview_schedules', 'activity_logs'
  )
  AND (column_name = 'id' OR column_name LIKE '%\_id' ESCAPE '\')
ORDER BY table_name, column_name;

-- ============================================================================
-- STEP 2 (MIGRATION): Execute in Supabase SQL Editor after reviewing Step 1.
-- ============================================================================
BEGIN;

-- Ensure pgcrypto is available for gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
    fk_rec RECORD;
    saved_fks JSONB := '[]'::JSONB;
    col_rec RECORD;
    pk_tables TEXT[] := ARRAY[
        'users', 'candidates', 'recruiters', 'job_sources', 'jobs',
        'saved_jobs', 'applications', 'resumes', 'extracted_skills',
        'assessments', 'questions', 'answers', 'interviews',
        'coding_results', 'scorecards', 'learning_roadmaps',
        'notifications', 'interview_schedules', 'activity_logs'
    ];
    tbl TEXT;
BEGIN
    -- 0. Safety check: abort cleanly if any target column references Supabase auth.users(id)
    --    (changing a UUID column linked to auth.users to VARCHAR(36) would break Supabase Auth FKs).
    IF EXISTS (
        SELECT 1
        FROM pg_constraint con
        JOIN pg_class cls ON cls.oid = con.conrelid
        JOIN pg_namespace nsp ON nsp.oid = cls.relnamespace
        JOIN pg_class ref_cls ON ref_cls.oid = con.confrelid
        JOIN pg_namespace ref_nsp ON ref_nsp.oid = ref_cls.relnamespace
        WHERE con.contype = 'f'
          AND nsp.nspname = 'public'
          AND cls.relname = ANY(pk_tables)
          AND ref_nsp.nspname <> 'public'
    ) THEN
        RAISE EXCEPTION 'Found a foreign key on target tables referencing a non-public schema (e.g. auth.users). Review Step 1 output before altering those columns.';
    END IF;

    -- 1. Save and temporarily drop public-schema foreign keys touching our target tables
    --    so PostgreSQL allows altering PK/FK column types cleanly.
    FOR fk_rec IN
        SELECT
            con.conname AS constraint_name,
            cls.relname AS child_table,
            pg_get_constraintdef(con.oid) AS constraint_def
        FROM pg_constraint con
        JOIN pg_class cls ON cls.oid = con.conrelid
        JOIN pg_namespace nsp ON nsp.oid = cls.relnamespace
        JOIN pg_class ref_cls ON ref_cls.oid = con.confrelid
        JOIN pg_namespace ref_nsp ON ref_nsp.oid = ref_cls.relnamespace
        WHERE con.contype = 'f'
          AND nsp.nspname = 'public'
          AND ref_nsp.nspname = 'public'
          AND (cls.relname = ANY(pk_tables) OR ref_cls.relname = ANY(pk_tables))
    LOOP
        saved_fks := saved_fks || jsonb_build_object(
            'table', fk_rec.child_table,
            'name', fk_rec.constraint_name,
            'def', fk_rec.constraint_def
        );
        EXECUTE format(
            'ALTER TABLE public.%I DROP CONSTRAINT %I',
            fk_rec.child_table,
            fk_rec.constraint_name
        );
    END LOOP;

    -- 2. Convert every existing non-VARCHAR(36) `id` column (e.g. BIGINT, UUID)
    --    to VARCHAR(36) while preserving every row's value via col::text.
    FOREACH tbl IN ARRAY pk_tables LOOP
        FOR col_rec IN
            SELECT column_name, data_type, is_identity, character_maximum_length
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = tbl
              AND (column_name = 'id' OR column_name IN (
                  'user_id', 'candidate_id', 'recruiter_id', 'source_id',
                  'job_id', 'resume_id', 'assessment_id', 'question_id',
                  'application_id', 'actor_user_id'
              ))
        LOOP
            IF col_rec.data_type <> 'character varying'
               OR (col_rec.character_maximum_length IS NOT NULL AND col_rec.character_maximum_length < 36) THEN

                -- Drop identity property (PostgreSQL 10+ int8/bigint identity)
                IF col_rec.is_identity = 'YES' THEN
                    EXECUTE format(
                        'ALTER TABLE public.%I ALTER COLUMN %I DROP IDENTITY IF EXISTS',
                        tbl, col_rec.column_name
                    );
                END IF;

                -- Drop old numeric/sequence default before altering type
                EXECUTE format(
                    'ALTER TABLE public.%I ALTER COLUMN %I DROP DEFAULT',
                    tbl, col_rec.column_name
                );

                -- Losslessly preserve existing values (e.g. 1 -> '1', uuid -> 'uuid-str')
                EXECUTE format(
                    'ALTER TABLE public.%I ALTER COLUMN %I TYPE VARCHAR(36) USING %I::text',
                    tbl, col_rec.column_name, col_rec.column_name
                );

                -- Give primary key columns a UUID string default for direct SQL inserts
                IF col_rec.column_name = 'id' THEN
                    EXECUTE format(
                        'ALTER TABLE public.%I ALTER COLUMN id SET DEFAULT gen_random_uuid()::text',
                        tbl
                    );
                END IF;

                RAISE NOTICE 'Converted %.% from % to VARCHAR(36) (rows preserved)',
                    tbl, col_rec.column_name, col_rec.data_type;
            END IF;
        END LOOP;
    END LOOP;

    -- 3. Re-create all saved foreign keys now that parent & child types match.
    FOR fk_rec IN
        SELECT
            elem->>'table' AS child_table,
            elem->>'name' AS constraint_name,
            elem->>'def' AS constraint_def
        FROM jsonb_array_elements(saved_fks) AS elem
    LOOP
        EXECUTE format(
            'ALTER TABLE public.%I ADD CONSTRAINT %I %s',
            fk_rec.child_table,
            fk_rec.constraint_name,
            fk_rec.constraint_def
        );
    END LOOP;
END $$;

COMMIT;

-- STEP 3 (VERIFY): Confirm all id / *_id columns are now character varying(36).
SELECT table_name, column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
      'users', 'candidates', 'recruiters', 'job_sources', 'jobs',
      'saved_jobs', 'applications', 'resumes', 'extracted_skills',
      'assessments', 'questions', 'answers', 'interviews',
      'coding_results', 'scorecards', 'learning_roadmaps',
      'notifications', 'interview_schedules', 'activity_logs'
  )
  AND (column_name = 'id' OR column_name IN (
      'user_id', 'candidate_id', 'recruiter_id', 'source_id',
      'job_id', 'resume_id', 'assessment_id', 'question_id',
      'application_id', 'actor_user_id'
  ))
ORDER BY table_name, column_name;
