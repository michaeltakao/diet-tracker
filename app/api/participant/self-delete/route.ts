/**
 * DELETE /api/participant/self-delete
 *
 * APPI / GDPR data-erasure endpoint. Deletes all personal data for the
 * authenticated user. This is a permanent, irreversible operation.
 *
 * Every table in lib/user-tables.ts is removed by the ON DELETE CASCADE from
 * public.profiles, except beta_feedback (SET NULL), which is deleted first.
 *
 * ?scope=data deletes the records only and keeps the account.
 *
 * The auth.users row is also deleted so the email address is purged.
 * After deletion the session is invalidated and the client must redirect
 * to /login.
 *
 * Response (200): { deletedAt: string }
 * 401 — not authenticated
 * 500 — deletion error (partial deletion may have occurred; log and alert)
 */

import { NextResponse } from 'next/server';
import { getServerUser, createServiceSupabase } from '@/lib/supabase-server';
import { ERASABLE_TABLES, PROFILE_RESET } from '@/lib/user-tables';

/** Delete every record but keep the account, the consent mark and the AI usage counter. */
async function deleteRecords(userId: string): Promise<NextResponse> {
  const svc = await createServiceSupabase();
  for (const table of ERASABLE_TABLES) {
    const { error } = await svc.from(table).delete().eq('user_id', userId);
    if (error) {
      // Not atomic: earlier tables are already empty. Deleting again is
      // harmless, so the user can simply retry.
      console.error(`[self-delete] ${table} delete failed:`, error);
      return NextResponse.json({ error: '記録の削除が完了しませんでした。もう一度お試しください。' }, { status: 500 });
    }
  }
  const { error } = await svc.from('profiles').update(PROFILE_RESET).eq('id', userId);
  if (error) {
    console.error('[self-delete] profile reset failed:', error);
    return NextResponse.json({ error: '記録の削除が完了しませんでした。もう一度お試しください。' }, { status: 500 });
  }
  return NextResponse.json({ deletedAt: new Date().toISOString() });
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (new URL(request.url).searchParams.get('scope') === 'data') return deleteRecords(user.id);

  const svc = await createServiceSupabase();

  // beta_feedback is ON DELETE SET NULL, not CASCADE: without this the text the
  // user wrote would survive the account.
  const { error: feedbackErr } = await svc.from('beta_feedback').delete().eq('user_id', user.id);
  if (feedbackErr) {
    console.error('[self-delete] beta_feedback delete failed:', feedbackErr);
    return NextResponse.json({ error: feedbackErr.message }, { status: 500 });
  }

  // Delete the profile row — all user data cascades.
  const { error: profileErr } = await svc
    .from('profiles')
    .delete()
    .eq('id', user.id);

  if (profileErr) {
    console.error('[self-delete] profiles delete failed:', profileErr);
    return NextResponse.json({ error: profileErr.message }, { status: 500 });
  }

  // Delete the auth user (purges email and login credentials).
  // Uses the GoTrue Admin API via the service-role key.
  const { error: authErr } = await svc.auth.admin.deleteUser(user.id);
  if (authErr) {
    // Profile data is already gone but the login credential survives — the
    // erasure is INCOMPLETE and must not be reported as success. The session
    // is still valid, so the client can retry: the profiles delete is a no-op
    // and this call runs again.
    console.error('[self-delete] auth.admin.deleteUser failed:', authErr);
    return NextResponse.json(
      { error: 'アカウント削除が完了しませんでした。もう一度お試しください。' },
      { status: 500 },
    );
  }

  return NextResponse.json({ deletedAt: new Date().toISOString() });
}
