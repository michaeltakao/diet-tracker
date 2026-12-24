'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { getInstructions, menuEntries, menuList, type MenuItem, type WorkoutMenu } from '@/lib/data';
import { LIST_EVENT } from '@/lib/data/synced-list';
import { instructionNotice, instructionsForText } from '@/lib/constraints';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatWeight, useWeightUnit } from '@/lib/units';
import { todayJst } from '@/lib/format-date';
import type { WorkoutEntry } from '@/lib/types';

const RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]';
const FIELD = `w-full px-3 py-2.5 rounded-xl border border-line-strong bg-surface-2 text-fg text-base ${RING}`;

interface Props {
  /** Today's entries, offered as the content of a new menu. */
  todayEntries: readonly WorkoutEntry[];
  onLog: (entries: WorkoutEntry[], menuName: string) => void;
}

const toItem = ({ name, category, musclePart, sets, reps, weight }: WorkoutEntry): MenuItem =>
  ({ name, category, ...(musclePart ? { musclePart } : {}), ...(sets ? { sets } : {}), ...(reps ? { reps } : {}), ...(weight ? { weight } : {}) });

/** Saved menus: create from typed names or from today's log, log all in one tap. */
export function WorkoutMenus({ todayEntries, onLog }: Props) {
  const { lang } = useLanguage();
  const { unit } = useWeightUnit();
  const en = lang === 'en';
  const [menus, setMenus] = useState<WorkoutMenu[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [items, setItems] = useState<MenuItem[]>([]);
  const [draft, setDraft] = useState({ name: '', sets: '', reps: '' });

  const load = useCallback(() => setMenus(menuList.list()), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe client-only data load on mount
    load();
    window.addEventListener(LIST_EVENT, load);
    return () => window.removeEventListener(LIST_EVENT, load);
  }, [load]);

  const describe = (i: MenuItem) => [
    i.name, i.weight ? formatWeight(i.weight, unit) : '', i.reps ? (en ? `${i.reps} reps` : `${i.reps}回`) : '', i.sets ? (en ? `${i.sets} sets` : `${i.sets}セット`) : '',
  ].filter(Boolean).join(' ');

  const addDraft = () => {
    if (!draft.name.trim()) return;
    const sets = parseInt(draft.sets, 10); const reps = parseInt(draft.reps, 10);
    setItems((v) => [...v, { name: draft.name.trim().slice(0, 100), category: 'strength', ...(sets > 0 ? { sets } : {}), ...(reps > 0 ? { reps } : {}) }]);
    setDraft({ name: '', sets: '', reps: '' });
  };
  const save = () => {
    if (!name.trim() || items.length === 0) return;
    menuList.add({ id: crypto.randomUUID(), name: name.trim().slice(0, 100), items, createdAt: new Date().toISOString() });
    setOpen(false); setName(''); setItems([]);
  };

  return (
    <section data-testid="workout-menus" className="bg-card rounded-2xl shadow-card border border-line p-4 mb-4">
      <h2 className="text-sm font-black text-fg mb-2">{en ? 'My menus' : 'マイメニュー'}</h2>
      {menus.length === 0 && !open && (
        <p className="text-xs text-muted mb-2">{en ? 'Save a set of exercises and log them in one tap.' : 'よくやる種目をまとめて登録すると、1タップで記録できます。'}</p>
      )}
      <ul className="space-y-2">
        {menus.map((m) => {
          const hits = [...new Set(m.items.flatMap((i) => instructionsForText(i.name, 'exercise', getInstructions())).map(instructionNotice))];
          return (
            <li key={m.id} className="bg-surface-2 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-fg">{m.name}</p>
                  <p className="text-xs text-muted leading-relaxed">{m.items.map(describe).join('、')}</p>
                </div>
                <button type="button" onClick={() => onLog(menuEntries(m, todayJst(), new Date().toISOString()), m.name)}
                  className={`shrink-0 min-h-11 px-3 rounded-xl text-xs font-black bg-brand-strong text-white ${RING}`}>{en ? 'Log all' : 'まとめて記録'}</button>
                <button type="button" onClick={() => menuList.remove(m.id)} aria-label={`${en ? 'Delete menu' : 'メニューを削除'}: ${m.name}`}
                  className={`shrink-0 min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl text-faint hover:text-danger ${RING}`}><Trash2 size={16} aria-hidden="true" /></button>
              </div>
              {hits.map((h) => <p key={h} role="status" className="text-xs text-warning leading-relaxed mt-1">{h}</p>)}
            </li>
          );
        })}
      </ul>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className={`mt-2 w-full min-h-11 rounded-xl text-xs font-bold bg-surface-2 text-fg hover:bg-line ${RING}`}>{en ? '+ New menu' : '＋ メニューを作る'}</button>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="menu-name" className="block text-xs font-bold text-muted mb-1">{en ? 'Menu name' : 'メニュー名'}</label>
            <input id="menu-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={en ? 'e.g. Leg day' : '例：脚の日'} autoComplete="off" className={FIELD} />
          </div>
          {items.length > 0 && (
            <ul className="space-y-1">
              {items.map((i, n) => (
                <li key={n} className="flex items-center justify-between text-sm text-fg bg-surface-2 rounded-xl pl-3">
                  {describe(i)}
                  <button type="button" onClick={() => setItems((v) => v.filter((_, k) => k !== n))} aria-label={`${en ? 'Remove' : '外す'}: ${i.name}`}
                    className={`min-w-11 min-h-11 inline-flex items-center justify-center text-faint rounded-xl ${RING}`}><Trash2 size={14} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="grid grid-cols-[1fr_4.5rem_4.5rem] gap-2">
            <input aria-label={en ? 'Exercise' : '種目'} list="workout-suggestions" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder={en ? 'Exercise' : '種目'} autoComplete="off" className={FIELD} />
            <input aria-label={en ? 'Reps' : '回数'} type="number" inputMode="numeric" min="1" value={draft.reps} onChange={(e) => setDraft({ ...draft, reps: e.target.value })} placeholder={en ? 'Reps' : '回数'} className={FIELD} />
            <input aria-label={en ? 'Sets' : 'セット数'} type="number" inputMode="numeric" min="1" value={draft.sets} onChange={(e) => setDraft({ ...draft, sets: e.target.value })} placeholder={en ? 'Sets' : 'セット'} className={FIELD} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={addDraft} disabled={!draft.name.trim()} className={`flex-1 min-h-11 rounded-xl text-xs font-bold bg-surface-2 text-fg disabled:opacity-40 ${RING}`}>{en ? 'Add exercise' : '種目を追加'}</button>
            {todayEntries.length > 0 && (
              <button type="button" onClick={() => setItems(todayEntries.map(toItem))} className={`flex-1 min-h-11 rounded-xl text-xs font-bold bg-surface-2 text-fg ${RING}`}>{en ? "Use today's log" : '今日の記録から作る'}</button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className={`flex-1 min-h-11 rounded-xl text-xs font-bold text-muted ${RING}`}>{en ? 'Cancel' : 'やめる'}</button>
            <button type="button" onClick={save} disabled={!name.trim() || items.length === 0} className={`flex-1 min-h-11 rounded-xl text-sm font-black bg-brand-strong text-white disabled:opacity-40 ${RING}`}>{en ? 'Save menu' : 'メニューを保存'}</button>
          </div>
        </div>
      )}
    </section>
  );
}
