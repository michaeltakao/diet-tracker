-- 033: one row per recommended item that was on screen, updated when the user
-- adopts, rejects or executes it. No instruction text, drug or condition.
CREATE TABLE public.rec_events (
  id             UUID        PRIMARY KEY,
  user_id        UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  batch_id       UUID        NOT NULL,
  logged_date    DATE        NOT NULL,
  rec_version    TEXT        NOT NULL,
  slot           TEXT        NOT NULL CHECK (slot IN ('morning', 'noon', 'evening')),
  item_type      TEXT        NOT NULL CHECK (item_type IN ('food', 'exercise')),
  item_id        TEXT        NOT NULL,
  item_name      TEXT        NOT NULL,
  position       SMALLINT    NOT NULL CHECK (position > 0),
  is_alternative BOOLEAN     NOT NULL DEFAULT false,
  excluded_count SMALLINT    NOT NULL DEFAULT 0 CHECK (excluded_count >= 0),
  shown_at       TIMESTAMPTZ NOT NULL,
  adopted_at     TIMESTAMPTZ NULL,
  rejected_at    TIMESTAMPTZ NULL,
  executed_at    TIMESTAMPTZ NULL,
  build_sha      TEXT        NULL,
  study_build    BOOLEAN     NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (adopted_at IS NULL OR rejected_at IS NULL),
  CHECK (executed_at IS NULL OR adopted_at IS NOT NULL)
);
CREATE INDEX rec_events_user_date ON public.rec_events (user_id, logged_date);
ALTER TABLE public.rec_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rec_events: user reads own rows" ON public.rec_events
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "rec_events: user inserts own rows" ON public.rec_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "rec_events: user updates own rows" ON public.rec_events
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
