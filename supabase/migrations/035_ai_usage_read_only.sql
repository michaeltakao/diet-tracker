-- 035: the daily AI limit counts rows of ai_usage, and 011 let users change or
-- delete their own rows, i.e. reset the limit. Users now only read them;
-- increment_ai_usage() (SECURITY DEFINER) stays the only way to write.
DROP POLICY "ai_usage: user owns rows" ON public.ai_usage;
CREATE POLICY "ai_usage: user reads own rows" ON public.ai_usage
  FOR SELECT USING (auth.uid() = user_id);
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.ai_usage FROM anon, authenticated;
