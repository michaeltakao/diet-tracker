/**
 * Apply every migration to a throw-away in-memory Postgres (PGlite) and check
 * RLS, deletion, the AI-usage lock and docs/trial/trial-metrics.sql against
 * hand-computed answers. Touches no real database.
 *
 *   npm i --prefix <tmp dir> @electric-sql/pglite
 *   PGLITE=<tmp dir>/node_modules/@electric-sql/pglite/dist/index.js node scripts/db-check.mjs
 *
 * auth.*, storage.* and the three API roles are minimal stand-ins for
 * Supabase; GoTrue and PostgREST themselves are not covered.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const { PGlite } = await import(pathToFileURL(process.env.PGLITE).href);
const db = new PGlite();
const root = new URL('..', import.meta.url);
let n = 0;
const ok = (name) => { n += 1; console.log(`ok ${n} - ${name}`); };
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const fails = async (sql, re, name) => { await assert.rejects(db.query(sql), re); ok(name); };

await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  CREATE SCHEMA auth; CREATE SCHEMA storage;
  CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb DEFAULT '{}');
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.uid', true), '')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;
  CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  CREATE TABLE storage.objects (id uuid, bucket_id text, name text);
  CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS $$ SELECT string_to_array(name, '/') $$;
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
`);
const files = readdirSync(new URL('supabase/migrations/', root)).filter((f) => f.endsWith('.sql')).sort();
for (const f of files) {
  try { await db.exec(readFileSync(new URL(`supabase/migrations/${f}`, root), 'utf8')); } catch (e) { throw new Error(`${f}: ${e.message}`); }
}
ok(`${files.length} migrations apply in order (${files[0]} … ${files.at(-1)})`);

const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', C = '00000000-0000-4000-8000-00000000000c';
for (const id of [A, B, C]) await db.query('INSERT INTO auth.users (id, email) VALUES ($1, $2)', [id, `${id.at(-1)}@example.com`]);
assert.equal((await rows('SELECT id FROM public.profiles')).length, 3);
ok('signing up creates a profile without consent');
assert.equal((await rows('SELECT 1 FROM public.profiles WHERE consented_at IS NOT NULL')).length, 0);
const as = async (id) => { await db.exec(`RESET ROLE; SELECT set_config('request.uid', '${id}', false); SET ROLE authenticated;`); };
const admin = () => db.exec('RESET ROLE');

// ── RLS on the new tables ──
const uuid = (k) => `10000000-0000-4000-8000-${String(k).padStart(12, '0')}`;
await as(A);
await db.query(`INSERT INTO public.user_instructions (user_id, kind, target, instructed_by) VALUES ($1, 'food', '納豆', 'doctor')`, [A]);
await db.query(`INSERT INTO public.workout_menus (user_id, name, items) VALUES ($1, '脚の日', '[{"name":"スクワット"}]')`, [A]);
await db.query(`INSERT INTO public.rec_events (id, user_id, batch_id, logged_date, rec_version, slot, item_type, item_id, item_name, position, shown_at) VALUES ($1, $2, $1, '2020-01-01', 'x', 'noon', 'food', 'x', 'x', 1, now())`, [uuid(1), A]);
await db.query(`UPDATE public.rec_events SET adopted_at = now(), executed_at = now() WHERE id = $1`, [uuid(1)]);
ok('owner can write instructions, menus and recommendation events');
await fails(`INSERT INTO public.user_instructions (user_id, kind, target, instructed_by) VALUES ('${B}', 'food', 'x', 'self')`, /row-level security/, 'cannot write an instruction for someone else');
await fails(`UPDATE public.rec_events SET adopted_at = NULL WHERE id = '${uuid(1)}'`, /check constraint/, 'executed without adopted is rejected');
await fails(`SELECT * FROM public.participant_codes`, /permission denied/, 'users cannot read participant codes');
await db.query('UPDATE public.profiles SET consented_at = now() WHERE id = $1', [A]).then(() => assert.fail('consent self-grant'), (e) => assert.match(e.message, /row-level security/));
ok('users cannot set their own consent');
await as(B);
for (const t of ['user_instructions', 'workout_menus', 'workout_goals', 'rec_events']) assert.equal((await rows(`SELECT 1 FROM public.${t}`)).length, 0);
ok("other users see none of A's rows");

// ── AI usage lock (035) ──
await as(A);
for (let i = 0; i < 3; i++) await db.query(`SELECT public.increment_ai_usage('analyze-food', 10)`);
await fails(`DELETE FROM public.ai_usage`, /permission denied/, 'users cannot delete their AI usage');
await fails(`UPDATE public.ai_usage SET calls = 0`, /permission denied/, 'users cannot reset their AI usage');
assert.equal((await rows('SELECT calls FROM public.ai_usage'))[0].calls, 3);
ok('the counter still counts through increment_ai_usage and is readable');

// ── Metrics against hand-computed answers ──
await admin();
await db.exec('TRUNCATE public.rec_events');
// day 0 = Monday 2026-11-02 for A and B; C never consented.
await db.query(`UPDATE public.profiles SET consented_at = '2026-11-01', study_start_at = '2026-11-02 12:00+09' WHERE id IN ($1, $2)`, [A, B]);
const day = (d) => new Date(Date.UTC(2026, 10, 2 + d)).toISOString().slice(0, 10);
const log = (t, id, d) => t === 'food'
  ? db.query(`INSERT INTO public.food_logs (user_id, logged_date, meal_type, name, calories) VALUES ($1, $2, 'lunch', 'x', 100)`, [id, day(d)])
  : db.query(`INSERT INTO public.workout_logs (user_id, logged_date, name, category) VALUES ($1, $2, 'x', 'other')`, [id, day(d)]);
for (let d = 0; d < 14; d++) await log('food', A, d);           // A: food on 14 of 28 days
await log('food', A, 0); await log('food', A, -1); await log('food', A, 28); // duplicate day, before day 0, after the window
await log('food', B, 0);                                          // B: active in week 1 only
for (const d of [0, 2, 7, 8, 9, 21]) await log('workout', A, d);  // A: 2, 3, 0, 1 workout days in weeks 1–4
const goal = (at, k) => db.query('INSERT INTO public.workout_goals (user_id, days_per_week, created_at) VALUES ($1, $2, $3)', [A, k, at]);
await goal('2026-11-01 09:00+09', 2); await goal('2026-11-18 09:00+09', 4); // the change mid-week 3 counts from week 4
let k = 10;
const ev = (id, batch, type, d, state) => db.query(
  `INSERT INTO public.rec_events (id, user_id, batch_id, logged_date, rec_version, slot, item_type, item_id, item_name, position, shown_at, adopted_at, executed_at, rejected_at)
   VALUES ($1, $2, $3, $4, 'rules-1', 'noon', $5, 'x', 'x', 1, now(), $6, $7, $8)`,
  [uuid(k++), id, uuid(batch), day(d), type, /[ax]/.test(state) ? 'now' : null, state === 'x' ? 'now' : null, state === 'r' ? 'now' : null]);
for (const s of ['x', 'a', 'r', '-']) await ev(A, 1, 'food', 1, s);
for (const s of ['-', '-']) await ev(A, 2, 'exercise', 2, s);
for (const s of ['a', '-']) await ev(B, 3, 'food', 0, s);
await ev(C, 4, 'food', 0, 'x');  // no consent: must not count
await ev(A, 5, 'food', 40, 'x'); // after the window

const sql = readFileSync(new URL('docs/trial/trial-metrics.sql', root), 'utf8');
const metrics = sql.split(/^-- T\d\./m).slice(1).map((s) => s.slice(s.search(/^with /m)).replace(/\(now\(\) at time zone 'Asia\/Tokyo'\)::date/, `date '2026-12-01'`));
assert.equal(metrics.length, 4);
const [t1, t2, t3, t4] = await Promise.all(metrics.map((m) => rows(m)));
const pick = (r, ...keys) => keys.map((key) => (r[key] === null ? null : Number(r[key])));
const all = t1.find((r) => r.who === '全体' && r.item_type === '計');
assert.deepEqual(pick(all, 'shown', 'adopted', 'executed', 'rejected', 'adoption_rate', 'execution_rate', 'batch_adoption'), [8, 3, 1, 1, 0.375, 0.125, 0.667]);
assert.deepEqual(pick(t1.find((r) => r.who === A && r.item_type === 'food'), 'shown', 'adopted', 'adoption_rate'), [4, 2, 0.5]);
assert.ok(!t1.some((r) => r.who === C));
ok('T1 adoption: 3 / 8 shown = 0.375, 2 of 3 batches; unconsented user and out-of-window rows excluded');
assert.deepEqual(t2.map((r) => pick(r, 'week', 'participants', 'active', 'retention')), [[1, 2, 2, 1], [2, 2, 1, 0.5], [3, 2, 0, 0], [4, 2, 1, 0.5]]);
ok('T2 retention by week: 1.0, 0.5, 0.0, 0.5');
assert.deepEqual(t3.map((r) => pick(r, 'weeks_with_goal', 'weeks_reached', 'adherence')), [[4, 2, 0.563]]); // (1 + 1 + 0 + 1/4) / 4
ok('T3 adherence uses the goal in force each Monday: 0.563');
assert.deepEqual(t4.map((r) => pick(r, 'days', 'food_rate', 'workout_rate', 'weight_rate')), [[28, 0.5, 0.214, 0], [28, 0.036, 0, 0]]);
ok('T4 logging rate: 14 / 28 = 0.5');

// ── Codes and deletion ──
await db.exec('SET ROLE service_role');
await db.query('INSERT INTO public.participant_codes (user_id) VALUES ($1), ($2) ON CONFLICT DO NOTHING', [A, B]);
await db.query('INSERT INTO public.participant_codes (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [A]);
const codes = await rows('SELECT code FROM public.participant_codes');
assert.equal(codes.length, 2); codes.forEach((c) => assert.match(c.code, /^P-[0-9a-f]{10}$/));
ok('service role assigns one stable code per participant');
await admin();
const fk = await rows(`SELECT c.conrelid::regclass::text AS t, a.attname AS col, c.confdeltype AS del FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1] WHERE c.contype = 'f' AND c.confrelid = 'public.profiles'::regclass`);
const notCascade = fk.filter((f) => f.del !== 'c');
console.log('  FK to profiles without CASCADE:', notCascade.length ? notCascade.map((f) => `${f.t}.${f.col} (${f.del})`).join(', ') : 'none');
await db.query('DELETE FROM auth.users WHERE id = $1', [A]);
let left = 0;
for (const f of fk) left += Number((await rows(`SELECT count(*) c FROM ${f.t} WHERE ${f.col} = '${A}'`))[0].c);
assert.equal(left, 0); assert.equal((await rows('SELECT 1 FROM public.profiles WHERE id = $1', [A])).length, 0);
ok(`deleting the account leaves 0 rows in ${fk.length} tables; B keeps ${(await rows('SELECT 1 FROM public.food_logs')).length} food row(s)`);
console.log('TABLES ' + fk.map((f) => f.t.replace('public.', '')).sort().join(','));
console.log(`all ${n} checks passed`);
