-- Shared portal state: calendar, courses, lessons, student profiles, and reminders.
-- Only authenticated application server routes access this table with the
-- Supabase service role key. RLS blocks browser clients from direct access.
CREATE TABLE IF NOT EXISTS public.academy_state (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT NOT NULL
);

ALTER TABLE public.academy_state ENABLE ROW LEVEL SECURITY;
