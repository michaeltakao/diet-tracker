import type { createServiceSupabase } from '@/lib/supabase-server';

type Service = Awaited<ReturnType<typeof createServiceSupabase>>;

/** Participant code per user id; creates missing codes. Service role only. Throws on failure. */
export async function getParticipantCodes(svc: Service, userIds: readonly string[]): Promise<Map<string, string>> {
  if (userIds.length === 0) return new Map();
  const { error: insertError } = await svc.from('participant_codes')
    .upsert(userIds.map((user_id) => ({ user_id })), { onConflict: 'user_id', ignoreDuplicates: true });
  if (insertError) throw insertError;
  const { data, error } = await svc.from('participant_codes').select('user_id, code').in('user_id', [...userIds]);
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.user_id, r.code]));
}
