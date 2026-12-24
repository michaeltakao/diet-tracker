/**
 * Next.js 16 Proxy (replaces middleware.ts from Next.js ≤15).
 *
 * Two responsibilities:
 * 1. Session refresh — update Supabase auth cookies on every request so that
 *    Server Components and Route Handlers always see a fresh session.
 * 2. Auth guard — redirect unauthenticated users to /login when Supabase is
 *    fully configured.
 *
 * The proxy does not check consent (vault ADR-007). In the study build the
 * root layout stops users whose consent is not confirmed (lib/consent.ts);
 * consent is a signed paper form, and profiles.consented_at is set by the
 * researcher after checking the form. Signing in therefore does NOT imply
 * consent — analysis and research export filter on consented_at IS NOT NULL.
 *
 * Guest mode: if NEXT_PUBLIC_SUPABASE_URL contains "placeholder" or "xxxx"
 * (i.e., the developer hasn't set up Supabase yet), all auth checks are
 * bypassed and the app runs in localStorage-only guest mode. With Supabase
 * configured, a user can still opt into guest mode per-device via the
 * dt-guest cookie (set by the login page's "Continue without an account"
 * link); the auth guard then passes unauthenticated page requests through.
 *
 * Study build (NEXT_PUBLIC_STUDY_BUILD=1, vault ADR-008 P0-10): the dt-guest
 * cookie is ignored, so a device that opted into guest mode before is sent to
 * /login like any anonymous visitor. Guest rows never reach Supabase and the
 * participant would be counted as dropped. The unconfigured-Supabase pass-
 * through above is unchanged (local dev only).
 *
 * See: docs/decisions/ADR-007-dual-write.md
 */

import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Returns true when the environment has real Supabase credentials.
 * NOTE: cannot import from lib/ — proxy runs at Edge before module resolution.
 */
function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
  const hasUrl = url.length > 0 && !url.includes('placeholder') && !url.includes('xxxx');
  const hasKey = key.length > 0 && !key.includes('placeholder');
  return hasUrl && hasKey;
}

/**
 * Same value as STUDY_BUILD in lib/study-build.ts (inlined at build time).
 * Read here directly, like isSupabaseConfigured(), and per call so tests can
 * switch it.
 */
function isStudyBuild(): boolean {
  return process.env.NEXT_PUBLIC_STUDY_BUILD === '1';
}

export async function proxy(request: NextRequest) {
  // ── Guest mode: pass through ───────────────────────────────────────────────
  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  // ── Build mutable response to carry refreshed cookies ─────────────────────
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  // ── Supabase server client (proxy context) ─────────────────────────────────
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, responseHeaders) {
          // Mutate request cookies so Server Components see the new values
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          // Rebuild response so we can write Set-Cookie headers
          response = NextResponse.next({ request });
          // Write cookies to the response
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Write anti-caching headers required by @supabase/ssr
          Object.entries(responseHeaders ?? {}).forEach(([k, v]) =>
            response.headers.set(k, v),
          );
        },
      },
    },
  );

  // ── Refresh session (IMPORTANT: must call before sending response) ─────────
  // getUser() validates the JWT with the Auth server and refreshes the session
  // if the access token has expired. This is the canonical proxy pattern.
  const { data: { user } } = await supabase.auth.getUser();

  // ── Auth guard ────────────────────────────────────────────────────────────
  const pathname = request.nextUrl.pathname;
  const isLoginPage      = pathname === '/login';
  const isAuthRoute      = pathname.startsWith('/auth/');
  const isApiRoute       = pathname.startsWith('/api/');
  const isOnboardingPage = pathname === '/onboarding';
  // The public marketing/landing page (app/page.tsx). Anonymous visitors
  // render it directly instead of bouncing to /login; authenticated users
  // and opted-in guests who land here get sent on to /dashboard below.
  const isRootPage       = pathname === '/';

  // First visit → /onboarding (FTUE D4). Page routes only.
  // The dt-onboarded cookie is per-device: a returning user on a new device
  // is re-prompted once (the wizard prefills from their profile and is
  // skippable in one tap). With placeholder Supabase env this proxy returns
  // at the top, so local guest dev stays ungated; production is configured.
  // The landing page is NOT exempt here. Anonymous, non-guest visitors still
  // reach it, but via the dedicated `!user && !isGuest && isRootPage`
  // pass-through below, which never consults needsOnboarding. Exempting `/`
  // from this flag instead would mean an opted-in guest (dt-guest=1) who
  // never finished onboarding gets bounced to /dashboard on their next visit
  // to `/`, skipping the wizard entirely.
  const needsOnboarding =
    !isOnboardingPage && !isApiRoute && !isAuthRoute && !isLoginPage &&
    request.cookies.get('dt-onboarded')?.value !== '1';
  const onboardingRedirect = () => {
    const onboardingUrl = request.nextUrl.clone();
    onboardingUrl.pathname = '/onboarding';
    return NextResponse.redirect(onboardingUrl);
  };
  const dashboardRedirect = () => NextResponse.redirect(new URL('/dashboard', request.url));

  // Unauthenticated → /login
  // Exception 1: explicit guest opt-in (dt-guest cookie, set by the login
  // page's "Continue without an account" link). Guests run localStorage-only;
  // AI routes still enforce their own gate in lib/api-guard.ts.
  // Exception 2: the public landing page itself — anonymous, non-guest
  // visitors render app/page.tsx directly instead of bouncing to /login.
  // The study build has no guest mode: the cookie is ignored (see header).
  const isGuest = !isStudyBuild() && request.cookies.get('dt-guest')?.value === '1';
  if (!user && isGuest && !isLoginPage) {
    if (needsOnboarding) return onboardingRedirect();
    // Fully onboarded guest landing on `/` → dashboard, not the landing page.
    if (isRootPage) return dashboardRedirect();
    return response;
  }
  if (!user && !isGuest && isRootPage) {
    return response; // anonymous visitor → public landing page, no redirect
  }
  if (!user && !isLoginPage && !isAuthRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    // Preserve the original destination so we can redirect back after login
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Authenticated + already on /login or the landing page → dashboard
  if (user && (isLoginPage || isRootPage)) {
    return dashboardRedirect();
  }

  // Authed onboarding gate.
  if (user && needsOnboarding) {
    return onboardingRedirect();
  }

  return response;
}

export const config = {
  matcher: [
    /**
     * Run proxy on all routes EXCEPT:
     * - Next.js static assets: _next/static, _next/image
     * - API routes: /api/* (these handle auth themselves via getServerUser())
     * - Static files with extensions: .ico, .svg, .png, .jpg, .webp, etc.
     * - PWA files: manifest, sw
     * - Generated icons: /icon, /apple-icon (app/icon.tsx, app/apple-icon.tsx —
     *   no file extension, so the extension rule below does not cover them)
     *
     * The negative lookahead (?!...) excludes those paths.
     */
    '/((?!_next/static|_next/image|api|favicon\\.ico|icon$|apple-icon$|manifest\\.webmanifest|sw\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|json|webmanifest)$).*)',
  ],
};
