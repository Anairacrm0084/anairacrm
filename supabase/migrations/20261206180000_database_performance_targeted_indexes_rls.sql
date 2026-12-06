-- Targeted production performance hardening.
-- Preserves all existing RLS policy predicates and role scopes.
-- Adds indexes for foreign keys reported by Supabase Performance Advisor.
-- Wraps auth helper calls in scalar subqueries to avoid per-row evaluation.
DO $$
DECLARE
  r record;
  v_using text;
  v_check text;
  v_sql text;
  v_cols text;
  v_idx text;
BEGIN
  FOR r IN
    SELECT c.conrelid, c.conname, c.conkey, ns.nspname, tbl.relname
    FROM pg_constraint c
    JOIN pg_class tbl ON tbl.oid = c.conrelid
    JOIN pg_namespace ns ON ns.oid = tbl.relnamespace
    WHERE c.contype = 'f'
      AND ns.nspname = 'public'
      AND NOT EXISTS (
        SELECT 1
        FROM pg_index i
        WHERE i.indrelid = c.conrelid
          AND i.indisvalid
          AND i.indisready
          AND (
            SELECT array_agg(k.attnum ORDER BY k.ord)
            FROM unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
          ) = (
            SELECT array_agg(ix.attnum ORDER BY ix.ord)
            FROM unnest(i.indkey::smallint[]) WITH ORDINALITY AS ix(attnum, ord)
            WHERE ix.ord <= cardinality(c.conkey)
          )
      )
  LOOP
    SELECT string_agg(format('%I', a.attname), ', ' ORDER BY k.ord)
      INTO v_cols
    FROM unnest(r.conkey) WITH ORDINALITY AS k(attnum, ord)
    JOIN pg_attribute a ON a.attrelid = r.conrelid AND a.attnum = k.attnum;
    v_idx := left('idx_fkperf_' || r.relname || '_' || r.conname, 63);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I.%I (%s)', v_idx, r.nspname, r.relname, v_cols);
  END LOOP;

  FOR r IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        coalesce(qual, '') ~* 'auth\.(uid|jwt|role)\('
        OR coalesce(with_check, '') ~* 'auth\.(uid|jwt|role)\('
      )
  LOOP
    v_using := CASE WHEN r.qual IS NULL THEN NULL ELSE
      regexp_replace(
        regexp_replace(
          regexp_replace(r.qual, 'auth\.uid\(\)', '(select auth.uid())', 'gi'),
          'auth\.jwt\(\)', '(select auth.jwt())', 'gi'
        ),
        'auth\.role\(\)', '(select auth.role())', 'gi'
      ) END;
    v_check := CASE WHEN r.with_check IS NULL THEN NULL ELSE
      regexp_replace(
        regexp_replace(
          regexp_replace(r.with_check, 'auth\.uid\(\)', '(select auth.uid())', 'gi'),
          'auth\.jwt\(\)', '(select auth.jwt())', 'gi'
        ),
        'auth\.role\(\)', '(select auth.role())', 'gi'
      ) END;
    v_sql := format('ALTER POLICY %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
    IF v_using IS NOT NULL THEN v_sql := v_sql || format(' USING (%s)', v_using); END IF;
    IF v_check IS NOT NULL THEN v_sql := v_sql || format(' WITH CHECK (%s)', v_check); END IF;
    EXECUTE v_sql;
  END LOOP;
END $$;
