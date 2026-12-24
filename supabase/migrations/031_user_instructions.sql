-- 031: instructions a user registered ("avoid X, my doctor / pharmacist said so").
-- Entered by the user; never derived from a drug or condition name.
CREATE TABLE public.user_instructions (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind          TEXT        NOT NULL CHECK (kind IN ('food', 'exercise')),
  target        TEXT        NOT NULL CHECK (char_length(target) BETWEEN 1 AND 100),
  instructed_by TEXT        NOT NULL CHECK (instructed_by IN ('doctor', 'pharmacist', 'self')),
  item_ids      TEXT[]      NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX user_instructions_user ON public.user_instructions (user_id);
ALTER TABLE public.user_instructions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_instructions: user owns rows" ON public.user_instructions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
COMMENT ON TABLE public.user_instructions IS
  'Health data. Foods / exercises the user was told to avoid, and by whom. Not part of the research export.';
