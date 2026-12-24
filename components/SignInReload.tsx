'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase';

const KEY = 'dt-signin-reload';

/**
 * Study build, page rendered for an anonymous visitor. The root layout does
 * not run again on client navigation, so a session that appears later (sign-in
 * finished in another tab) would skip the consent check: load the page again.
 * At most once a minute, in case the server does not see the session.
 */
export function SignInReload() {
  useEffect(() => {
    const { data: { subscription } } = createClient().auth.onAuthStateChange((_event, session) => {
      if (!session) return;
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 60_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    });
    return () => subscription.unsubscribe();
  }, []);
  return null;
}
