import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DAILY_QUOTAS, GLOBAL_DAILY_QUOTA, type AiRouteName } from '@/lib/rate-limit';

let usage: { route: string; calls: number }[] | Error = [];
let consent: 'consented' | 'pending' | 'error' = 'consented';
const queries: Record<string, unknown>[] = [];

vi.mock('@/lib/consent', () => ({ getConsentStatus: async () => consent }));
vi.mock('@/lib/supabase-server', () => ({
  getServerUser: async () => ({ id: 'u1' }),
  createServerSupabase: async () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = { table };
      queries.push(q);
      const chain = {
        select: () => chain,
        eq: (k: string, v: unknown) => { q[k] = v; return chain; },
        then: (done: (r: unknown) => unknown) => done(usage instanceof Error ? { data: null, error: usage } : { data: usage, error: null }),
      };
      return chain;
    },
  }),
}));

const guard = async (route: AiRouteName) => {
  const { guardAiRoute } = await import('@/lib/api-guard');
  return guardAiRoute(new Request('http://x/api'), route);
};
const statusOf = (r: Awaited<ReturnType<typeof guard>>) => ('blocked' in r && r.blocked ? r.blocked.status : 200);

beforeEach(() => { vi.resetModules(); usage = []; consent = 'consented'; queries.length = 0; });
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe('daily AI limit', () => {
  it.each(Object.entries(DAILY_QUOTAS) as [AiRouteName, number][])('%s: allowed at limit − 1, refused at %i and above', async (route, limit) => {
    usage = [{ route, calls: limit - 1 }];
    expect(statusOf(await guard(route))).toBe(200);
    usage = [{ route, calls: limit }];
    expect(statusOf(await guard(route))).toBe(429);
    usage = [{ route, calls: limit + 1 }];
    expect(statusOf(await guard(route))).toBe(429);
  });
  it('all routes together stop at the global limit', async () => {
    usage = [{ route: 'product-lookup', calls: 299 }, { route: 'other', calls: GLOBAL_DAILY_QUOTA - 300 }];
    expect(statusOf(await guard('analyze-food'))).toBe(200);
    usage = [{ route: 'product-lookup', calls: 299 }, { route: 'other', calls: GLOBAL_DAILY_QUOTA - 299 }];
    expect(statusOf(await guard('analyze-food'))).toBe(429);
  });
  it('refuses when the counter cannot be read', async () => {
    usage = new Error('db down');
    expect(statusOf(await guard('analyze-food'))).toBe(503);
  });
  it('counts per user and per JST day', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T15:30:00Z') }); // 00:30 on the 25th in Japan
    await guard('analyze-food');
    expect(queries[0]).toMatchObject({ table: 'ai_usage', user_id: 'u1', usage_date: '2026-12-25' });
  });
});

describe('consent in the study build', () => {
  it.each(['pending', 'error'] as const)('%s → 403 before any AI call', async (c) => {
    vi.stubEnv('NEXT_PUBLIC_STUDY_BUILD', '1');
    consent = c;
    expect(statusOf(await guard('analyze-food'))).toBe(403);
  });
  it('consented → allowed; the normal build does not ask', async () => {
    vi.stubEnv('NEXT_PUBLIC_STUDY_BUILD', '1');
    expect(statusOf(await guard('analyze-food'))).toBe(200);
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_STUDY_BUILD', '');
    consent = 'pending';
    expect(statusOf(await guard('analyze-food'))).toBe(200);
  });
});
