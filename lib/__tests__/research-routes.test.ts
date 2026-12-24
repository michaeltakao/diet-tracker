/** Export and self-delete routes against an in-memory service client. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERASABLE_TABLES } from '@/lib/user-tables';

type Row = Record<string, unknown>;
const A = 'aaaaaaaa-0000-4000-8000-000000000001', B = 'bbbbbbbb-0000-4000-8000-000000000002', R = 'cccccccc-0000-4000-8000-000000000003';
const db = { user: A as string | null, role: 'researcher', tables: {} as Record<string, Row[]>, fail: new Set<string>(), deletedUsers: [] as string[], log: [] as string[] };

function from(t: string) {
  const f: ((r: Row) => boolean)[] = [];
  let op: 'select' | 'delete' | 'update' = 'select', patch: Row = {}, range: [number, number] = [0, 999], single = false;
  const run = () => {
    if (db.fail.has(t)) return { data: null, error: { message: 'down' } };
    const all = (db.tables[t] ??= []), hit = all.filter((r) => f.every((x) => x(r)));
    if (op === 'delete') { db.log.push(`delete ${t}`); db.tables[t] = all.filter((r) => !hit.includes(r)); return { error: null }; }
    if (op === 'update') { hit.forEach((r) => Object.assign(r, patch)); return { error: null }; }
    const page = hit.slice(range[0], range[1] + 1);
    return { data: single ? page[0] ?? null : page, error: null };
  };
  const q = {
    select: () => q, order: () => q, single: () => { single = true; return q; }, maybeSingle: () => { single = true; return q; },
    delete: () => { op = 'delete'; return q; }, update: (p: Row) => { op = 'update'; patch = p; return q; },
    eq: (k: string, v: unknown) => { f.push((r) => r[k] === v); return q; }, in: (k: string, v: unknown[]) => { f.push((r) => v.includes(r[k])); return q; },
    not: (k: string) => { f.push((r) => r[k] != null); return q; }, range: (a: number, b: number) => { range = [a, b]; return q; },
    insert: async (r: Row) => { if (db.fail.has(t)) return { error: { message: 'down' } }; (db.tables[t] ??= []).push(r); return { error: null }; },
    upsert: async (rows: Row[]) => { for (const r of rows) if (!(db.tables[t] ??= []).some((x) => x.user_id === r.user_id)) db.tables[t].push({ ...r, code: `P-${String(r.user_id).slice(0, 4)}` }); return { error: null }; },
    then: (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no),
  };
  return q;
}
const client = { from, auth: { admin: { deleteUser: async (id: string) => { db.deletedUsers.push(id); return { error: null }; } }, signOut: async () => ({ error: null }) } };
vi.mock('@/lib/supabase-server', () => ({
  getServerUser: async () => (db.user ? { id: db.user } : null), createServerSupabase: async () => client, createServiceSupabase: async () => client,
}));

import { GET } from '@/app/api/research/export/route';
import { DELETE } from '@/app/api/participant/self-delete/route';

const get = (q = '') => GET(new Request(`http://x/api/research/export${q}`));
beforeEach(() => {
  db.user = R; db.fail.clear(); db.deletedUsers = []; db.log = [];
  db.tables = {
    profiles: [{ id: A, role: 'participant', consented_at: 'x', study_start_at: '2026-11-01T16:00:00Z', medications: ['ワーファリン'] }, { id: B, role: 'participant', consented_at: null }, { id: R, role: 'researcher', consented_at: null }],
    food_logs: [...Array.from({ length: 1500 }, (_, i) => ({ id: `row-${i}`, user_id: A, name: '母の手料理', calories: i })), { id: 'row-b', user_id: B, name: 'x', calories: 9999 }],
    beta_feedback: [{ id: 'f', user_id: A, message: '感想' }],
  };
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('GET /api/research/export', () => {
  it('returns every row past the 1000-row page, only consented users, no ids or typed text', async () => {
    const res = await get();
    const text = await res.text(), body = JSON.parse(text);
    expect(res.status).toBe(200);
    expect(body.food_logs).toHaveLength(1500);
    expect(body.participants).toEqual([{ participant: 'P-aaaa', day0: '2026-11-02' }]);
    for (const secret of [A, B, R, 'row-', '母の手料理', 'ワーファリン', '9999']) expect(text).not.toContain(secret);
    expect(db.tables.researcher_access_log).toHaveLength(1);
  });
  it('CSV too', async () => {
    const text = await (await get('?table=food_logs&format=csv')).text();
    expect(text.split('\n')).toHaveLength(1501);
    expect(text).not.toContain(A);
    expect(text).not.toContain('母の手料理');
  });
  it('participants and anonymous callers are refused; free-text tables are not exportable', async () => {
    db.user = A; expect((await get()).status).toBe(403);
    db.user = null; expect((await get()).status).toBe(401);
    db.user = R;
    for (const t of ['beta_feedback', 'profiles', 'user_instructions', 'participant_codes']) expect((await get(`?table=${t}`)).status).toBe(400);
  });
  it('no audit record → no data', async () => {
    db.fail.add('researcher_access_log');
    expect((await get()).status).toBe(500);
  });
});

describe('DELETE /api/participant/self-delete', () => {
  const del = (q = '') => DELETE(new Request(`http://x/api/participant/self-delete${q}`, { method: 'DELETE' }));
  it('scope=data empties every record table and health column, keeps the account and consent', async () => {
    db.user = A;
    expect((await del('?scope=data')).status).toBe(200);
    expect(db.log).toEqual(ERASABLE_TABLES.map((t) => `delete ${t}`));
    expect(db.tables.food_logs.map((r) => r.user_id)).toEqual([B]);
    expect(db.tables.profiles[0]).toMatchObject({ id: A, consented_at: 'x', medications: [] });
    expect(db.deletedUsers).toEqual([]);
  });
  it('account deletion removes the feedback text, the profile and the login', async () => {
    db.user = A;
    expect((await del()).status).toBe(200);
    expect(db.tables.beta_feedback).toEqual([]);
    expect(db.tables.profiles.map((r) => r.id)).toEqual([B, R]);
    expect(db.deletedUsers).toEqual([A]);
  });
  it('reports a failure instead of success', async () => {
    db.user = A; db.fail.add('weight_logs');
    expect((await del('?scope=data')).status).toBe(500);
    db.user = null; expect((await del()).status).toBe(401);
  });
});
