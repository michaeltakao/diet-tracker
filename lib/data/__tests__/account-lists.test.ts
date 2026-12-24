/**
 * Lists that follow the account (instructions, health profile, goals), the
 * fail-closed rule, recommendation log rows and device erasure.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import type { UserInstruction } from '@/lib/constraints';

type Row = Record<string, unknown>;
const srv = { tables: {} as Record<string, Row[]>, failing: new Set<string>(), online: true, session: 'u1' as string | null };

function from(t: string) {
  const list = () => (srv.tables[t] ??= []);
  const err = () => (srv.failing.has(t) ? { message: 'down', code: 'X' } : null);
  const filtered = (act: (match: (r: Row) => boolean) => { data?: unknown; error: unknown }) => {
    const f: ((r: Row) => boolean)[] = [];
    const run = () => act((r) => f.every((x) => x(r)));
    const q = {
      eq: (k: string, v: unknown) => { f.push((r) => r[k] === v); return q; },
      in: (k: string, v: unknown[]) => { f.push((r) => v.includes(r[k])); return q; },
      maybeSingle: async () => { const r = run(); return { data: (r.data as Row[] | null)?.[0] ?? null, error: r.error }; },
      then: (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no),
    };
    return q;
  };
  return {
    upsert: async (rows: Row | Row[]) => {
      if (err()) return { error: err() };
      for (const r of [rows].flat()) srv.tables[t] = [...list().filter((x) => x.id !== r.id), { ...r }];
      return { error: null };
    },
    insert: async (r: Row) => { if (!err()) list().push({ ...r }); return { error: err() }; },
    select: () => filtered((m) => (err() ? { data: null, error: err() } : { data: list().filter(m), error: null })),
    update: (patch: Row) => filtered((m) => { if (!err()) list().filter(m).forEach((r) => Object.assign(r, patch)); return { error: err() }; }),
    delete: () => filtered((m) => { if (!err()) srv.tables[t] = list().filter((r) => !m(r)); return { error: err() }; }),
  };
}
const client = { from, auth: { getSession: async () => ({ data: { session: srv.session ? { user: { id: srv.session } } : null }, error: null }) } };
vi.mock('../_write', () => ({ getWriteContext: async () => (srv.online && srv.session ? { userId: srv.session, supabase: client } : null) }));
vi.mock('@/lib/supabase', () => ({ isSupabaseConfigured: () => true, createClient: () => client, getCurrentUser: async () => null }));

import { confirmInstructions } from '../account-sync';
import { getHealthProfile, updateHealthProfile, DEFAULT_HEALTH_PROFILE } from '../health-profile';
import { getInstructions, instructionList } from '../instructions';
import { currentWeeklyGoal, menuEntries, setWeeklyGoal, weeklyGoalList, workoutDaysThisWeek } from '../workout-plan';
import { adopt, execute, getRecommendations, markShown, reject, undoExecute } from '../recommendations';
import { flush, idle, listQueued, write, __resetOutboxForTests } from '../outbox';
import { getAppData } from '@/lib/storage';
import { clearDeviceData } from '@/lib/device-data';

const natto = (id = 'i1'): UserInstruction => ({ id, kind: 'food', target: '納豆', by: 'doctor', itemIds: [], createdAt: '2026-12-01T00:00:00Z' });
const row = (id: string, user: string): Row => ({ id, user_id: user, kind: 'food', target: '卵', instructed_by: 'pharmacist', item_ids: [], created_at: '2026-12-01T00:00:00Z' });
const settle = async () => { await new Promise((r) => setTimeout(r, 20)); await idle(); };

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal('window', Object.assign(new EventTarget(), {}));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k),
  });
  vi.stubGlobal('indexedDB', new IDBFactory());
  __resetOutboxForTests();
  srv.tables = { profiles: [{ id: 'u1', health_conditions: [], dietary_restrictions: ['ヴィーガン'], medications: ['ワーファリン'], age: 40, fitness_goal: 'maintenance', activity_level: 'sedentary' }, { id: 'u2', health_conditions: [], dietary_restrictions: [], medications: [] }] };
  srv.failing.clear(); srv.online = true; srv.session = 'u1';
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('a new device must know the instructions before recommending', () => {
  it('pulls instructions and restrictions, then is ready', async () => {
    srv.tables.user_instructions = [row('s1', 'u1'), row('s2', 'u2')];
    expect(await confirmInstructions()).toBe('ready');
    expect(getInstructions().map((i) => i.id)).toEqual(['s1']);
    expect(getHealthProfile().dietaryRestrictions).toEqual(['ヴィーガン']);
  });
  it.each(['user_instructions', 'profiles'])('blocked when %s cannot be read', async (t) => {
    srv.failing.add(t);
    expect(await confirmInstructions()).toBe('blocked');
  });
  it('blocked when signed in but offline; ready offline after one good sync', async () => {
    srv.online = false;
    expect(await confirmInstructions()).toBe('blocked');
    srv.online = true;
    expect(await confirmInstructions()).toBe('ready');
    srv.online = false;
    expect(await confirmInstructions()).toBe('ready');
  });
  it('guest: the device is the only copy', async () => {
    srv.session = null;
    expect(await confirmInstructions()).toBe('ready');
  });
  it('another account on the same device inherits nothing', async () => {
    await confirmInstructions();
    instructionList.add(natto()); await instructionList.sync();
    srv.session = 'u2';
    expect(await confirmInstructions()).toBe('ready');
    expect(getInstructions()).toEqual([]);
    expect(getHealthProfile().dietaryRestrictions).toEqual([]);
  });
  it('onboarding before the first sync does not blank the server lists', async () => {
    updateHealthProfile({ ...DEFAULT_HEALTH_PROFILE, age: 41 });
    await settle();
    expect(srv.tables.profiles[0]).toMatchObject({ age: 41, dietary_restrictions: ['ヴィーガン'], medications: ['ワーファリン'] });
    expect(getHealthProfile().dietaryRestrictions).toEqual(['ヴィーガン']);
    // Once merged, clearing a restriction on purpose does reach the server.
    updateHealthProfile({ ...getHealthProfile(), dietaryRestrictions: [] });
    await settle();
    expect(srv.tables.profiles[0].dietary_restrictions).toEqual([]);
  });
});

describe('synced list', () => {
  it('keeps an offline add and an offline delete, then sends both', async () => {
    srv.tables.user_instructions = [row('s1', 'u1')];
    await instructionList.sync();
    srv.failing.add('user_instructions');
    instructionList.add(natto()); instructionList.remove('s1');
    await instructionList.sync();
    expect(getInstructions().map((i) => i.id)).toEqual(['i1']);
    srv.failing.clear();
    expect(await instructionList.sync()).toBe(true);
    expect(srv.tables.user_instructions.map((r) => [r.id, r.user_id, r.target])).toEqual([['i1', 'u1', '納豆']]);
  });
});

describe('weekly goal and menus', () => {
  it('keeps the history and uses the newest goal; rejects bad values', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-01T00:00:00Z'), toFake: ['Date'] });
    setWeeklyGoal(2);
    vi.setSystemTime(new Date('2026-12-08T00:00:00Z'));
    setWeeklyGoal(4); setWeeklyGoal(4); setWeeklyGoal(0); setWeeklyGoal(8); setWeeklyGoal(2.5);
    vi.useRealTimers();
    expect(currentWeeklyGoal()).toBe(4);
    expect(weeklyGoalList.list()).toHaveLength(2);
  });
  it('counts distinct days from Monday', () => {
    const days = ['2026-12-20', '2026-12-21', '2026-12-21', '2026-12-24'].map((date) => ({ date }));
    expect(workoutDaysThisWeek(days, '2026-12-24')).toBe(2); // Sunday 20th is last week
  });
  it('one tap makes one entry per exercise', () => {
    let n = 0;
    const out = menuEntries({ id: 'm', name: '脚', createdAt: '', items: [{ name: 'スクワット', category: 'strength', sets: 3, reps: 10 }, { name: 'ランジ', category: 'strength' }] }, '2026-12-24', 'T', () => `e${++n}`);
    expect(out).toEqual([
      { name: 'スクワット', category: 'strength', sets: 3, reps: 10, id: 'e1', date: '2026-12-24', addedAt: 'T' },
      { name: 'ランジ', category: 'strength', id: 'e2', date: '2026-12-24', addedAt: 'T' },
    ]);
  });
});

describe('recommendation log', () => {
  it('shown → adopted → executed → undone, one row per item', async () => {
    await confirmInstructions();
    const batch = getRecommendations();
    const id = batch.items[0].eventId;
    markShown(id); await settle();
    expect(srv.tables.rec_events).toHaveLength(1);
    expect(srv.tables.rec_events[0]).toMatchObject({ id, user_id: 'u1', adopted_at: null, executed_at: null, position: 1 });
    adopt(id); execute(id); execute(id); await settle();
    expect(srv.tables.rec_events).toHaveLength(1);
    expect(srv.tables.rec_events[0].adopted_at).toBeTruthy();
    expect(srv.tables.rec_events[0].executed_at).toBeTruthy();
    expect(getAppData().foodEntries.map((e) => [e.name, e.macrosEntered])).toEqual([[batch.items[0].name, false]]);
    undoExecute(id); await settle();
    expect(srv.tables.rec_events[0].executed_at).toBeNull();
    expect(getAppData().foodEntries).toEqual([]);
  });
  it('reject clears an adoption; the row carries no health data', async () => {
    await confirmInstructions();
    instructionList.add(natto());
    const { items } = getRecommendations();
    adopt(items[1].eventId); reject(items[1].eventId); await settle();
    const r = srv.tables.rec_events[0];
    expect(r.adopted_at).toBeNull(); expect(r.rejected_at).toBeTruthy();
    expect(JSON.stringify(r)).not.toMatch(/納豆|ワーファリン|ヴィーガン/);
  });
  it('re-opening keeps the batch; a new instruction replaces it at once', async () => {
    await confirmInstructions();
    const a = getRecommendations();
    expect(getRecommendations().id).toBe(a.id);
    instructionList.add({ ...natto(), target: a.items[0].name });
    const b = getRecommendations();
    expect(b.id).not.toBe(a.id);
    expect(b.items.map((i) => i.id)).not.toContain(a.items[0].id);
  });
  it('a missing rec_events table does not hold back meals', async () => {
    await confirmInstructions();
    const real = client.from;
    client.from = (t: string) => t === 'rec_events' ? { ...real(t), upsert: async () => ({ error: { code: 'PGRST205', message: 'no table' } }) } : real(t);
    markShown(getRecommendations().items[0].eventId);
    await write({ kind: 'upsert', table: 'food_logs', row: { id: 'f1', logged_date: '2026-12-24' }, onConflict: 'id' });
    await idle();
    client.from = real;
    expect(srv.tables.food_logs).toHaveLength(1);
    expect((await listQueued()).map((q) => q.op.table)).toEqual(['rec_events']);
    await flush();
    expect(srv.tables.rec_events).toHaveLength(1);
  });
});

it('clearDeviceData removes records and queued writes, keeps display settings', async () => {
  srv.online = false;
  instructionList.add(natto()); setWeeklyGoal(3); updateHealthProfile(DEFAULT_HEALTH_PROFILE);
  await write({ kind: 'upsert', table: 'food_logs', row: { id: 'f1', logged_date: '2026-12-24' }, onConflict: 'id' });
  store.set('diet-tracker-lang', 'ja');
  await clearDeviceData();
  expect([...store.keys()]).toEqual(['diet-tracker-lang']);
  expect(await listQueued()).toEqual([]);
});
