-- 032: workout menus and the weekly goal (workout days per week).
CREATE TABLE public.workout_menus (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name       TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  items      JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX workout_menus_user ON public.workout_menus (user_id);
ALTER TABLE public.workout_menus ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workout_menus: user owns rows" ON public.workout_menus
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- One row per change; the newest row is the current goal. Adherence in a past
-- week uses the goal in force that week (docs/trial/trial-metrics.sql).
CREATE TABLE public.workout_goals (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  days_per_week SMALLINT    NOT NULL CHECK (days_per_week BETWEEN 1 AND 7),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX workout_goals_user_created ON public.workout_goals (user_id, created_at);
ALTER TABLE public.workout_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workout_goals: user owns rows" ON public.workout_goals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
