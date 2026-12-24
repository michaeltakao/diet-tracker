-- 034: random code that replaces user_id in the research export.
-- RLS is on with no policy: only the service role can read the mapping.
-- Deleting the account deletes the mapping (cascade).
CREATE TABLE public.participant_codes (
  user_id    UUID        PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  code       TEXT        NOT NULL UNIQUE
             DEFAULT ('P-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.participant_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.participant_codes FROM anon, authenticated;
COMMENT ON TABLE public.participant_codes IS
  'Pseudonym per participant. The mapping itself must never be exported.';
