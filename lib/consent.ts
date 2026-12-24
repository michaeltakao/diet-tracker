/**
 * Study consent (vault ADR-007): a signed paper form. The researcher checks
 * it and sets profiles.consented_at (docs/trial/consent-roster.sql); the user
 * cannot change that column. In the study build, app/layout.tsx shows the
 * waiting screen and lib/api-guard.ts refuses AI calls until it is set.
 */
import { createServerSupabase } from '@/lib/supabase-server';

export type ConsentStatus = 'consented' | 'pending' | 'error';

export async function getConsentStatus(userId: string): Promise<ConsentStatus> {
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.from('profiles').select('consented_at, role').eq('id', userId).maybeSingle();
    if (error) { console.error('[consent] lookup failed:', error.message); return 'error'; }
    return data && (data.consented_at !== null || data.role === 'researcher') ? 'consented' : 'pending';
  } catch (err) {
    console.error('[consent] lookup failed:', err);
    return 'error';
  }
}
