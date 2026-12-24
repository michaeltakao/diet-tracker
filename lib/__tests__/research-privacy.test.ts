import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { EXPORT_COLUMNS, EXPORT_TABLES, pseudonymise, toCsv } from '@/lib/research-export';
import { ERASABLE_TABLES, KEPT_TABLES } from '@/lib/user-tables';

const UID = '00000000-0000-4000-8000-00000000000a';
const codes = new Map([[UID, 'P-0123456789']]);

describe('pseudonymised export', () => {
  it.each(EXPORT_TABLES)('%s: no user id, row id or typed text leaves', (table) => {
    const typed = 'typed by the participant';
    const row = {
      ...Object.fromEntries(EXPORT_COLUMNS[table].map((c) => [c, 1])),
      id: UID, user_id: UID, notes: typed, message: typed, photo_url: typed, source_id: typed, display_name: typed,
      ...(table === 'rec_events' ? {} : { name: typed }),
    };
    const [out] = pseudonymise(table, [row], codes);
    expect(out.participant).toBe('P-0123456789');
    expect(JSON.stringify(out)).not.toContain(UID);
    expect(JSON.stringify(out)).not.toContain(typed);
    expect(toCsv([out])).not.toContain(UID);
  });
  it('drops a row whose user has no code', () => {
    expect(pseudonymise('weight_logs', [{ user_id: 'unknown', weight_kg: 60 }], codes)).toEqual([]);
  });
  it('no exported column is an identifier, health field or free text', () => {
    for (const c of Object.values(EXPORT_COLUMNS).flat()) {
      expect(c).not.toMatch(/^(id|user_id|name|notes|message|photo_url|source_id|email|display_name|batch_id)$|condition|medication|instruct|target/);
    }
  });
});

describe('deletion covers the schema', () => {
  it('every table that references profiles is either erased or listed as kept', () => {
    const dir = 'supabase/migrations';
    const found = new Set<string>();
    for (const f of readdirSync(dir)) {
      const sql = readFileSync(`${dir}/${f}`, 'utf8').replace(/--.*$/gm, '');
      for (const m of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?public\.(\w+)\s*\(([\s\S]*?)\n\);/g)) {
        if (/REFERENCES public\.profiles/.test(m[2])) found.add(m[1]);
      }
    }
    expect(found.size).toBeGreaterThan(30);
    expect([...found].sort()).toEqual([...ERASABLE_TABLES, ...Object.keys(KEPT_TABLES)].sort());
  });
});
