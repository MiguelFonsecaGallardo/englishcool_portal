-- Public student registration requests. Reads and writes are server-side only
-- and use SUPABASE_SERVICE_ROLE_KEY; browser access remains blocked by RLS.
CREATE TABLE IF NOT EXISTS public.access_requests (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  desired_username TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'B1 Intermediate',
  password_hash TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS access_requests_pending_username_key
  ON public.access_requests (LOWER(desired_username))
  WHERE status = 'pending';

ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;
