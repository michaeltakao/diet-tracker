'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { getInstructions, instructionList } from '@/lib/data';
import { LIST_EVENT } from '@/lib/data/synced-list';
import {
  EXERCISE_PRESETS, FOOD_PRESETS, INSTRUCTED_BY_LABEL, excludedIdsOf, matchCatalogue,
  type InstructedBy, type ItemKind, type UserInstruction,
} from '@/lib/constraints';
import { EXERCISE_CANDIDATES, FOOD_CANDIDATES } from '@/lib/candidates';
import { MedicalNotice } from '@/components/MedicalNotice';

const CATALOGUE: Record<ItemKind, ReadonlyArray<{ id: string; name: string }>> = { food: FOOD_CANDIDATES, exercise: EXERCISE_CANDIDATES };
const RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]';
const chip = (on: boolean) => `px-3 min-h-11 rounded-xl text-xs font-bold ${RING} ${on ? 'bg-brand-strong text-white' : 'bg-surface-2 text-muted hover:bg-line'}`;

/**
 * Register what a doctor / pharmacist told the user to avoid. Saved at once
 * (not with the settings form), because the recommendations depend on it.
 * The user sees which catalogue items each entry removes and can tick more.
 */
export function InstructionSection({ className = '' }: { className?: string }) {
  const [saved, setSaved] = useState<UserInstruction[]>([]);
  const [kind, setKind] = useState<ItemKind>('food');
  const [target, setTarget] = useState('');
  const [by, setBy] = useState<InstructedBy>('doctor');
  const [picked, setPicked] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(() => setSaved(getInstructions()), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe client-only data load on mount
    load();
    window.addEventListener(LIST_EVENT, load);
    return () => window.removeEventListener(LIST_EVENT, load);
  }, [load]);

  const matched = useMemo(() => new Set(matchCatalogue(target, kind)), [target, kind]);
  const nameOf = (k: ItemKind, id: string) => CATALOGUE[k].find((c) => c.id === id)?.name ?? id;
  const text = target.trim();
  const noMatch = text !== '' && matched.size === 0;

  const reset = () => { setTarget(''); setPicked([]); setShowAll(false); };
  const add = () => {
    if (!text) return;
    instructionList.add({
      id: crypto.randomUUID(), kind, target: text.slice(0, 100), by,
      itemIds: picked.filter((id) => !matched.has(id)), createdAt: new Date().toISOString(),
    });
    reset();
  };

  return (
    <section id="instructions" data-testid="instructions" className={`bg-card rounded-2xl shadow-card border border-line p-4 space-y-4 scroll-mt-4 ${className}`}>
      <div>
        <h2 className="text-sm font-black text-fg">医師・薬剤師の指示（避けるもの）</h2>
        <p className="text-xs text-muted mt-1 leading-relaxed">
          登録したものは、おすすめから必ず外れます。アプリが薬名から制限を決めることはありません。
        </p>
      </div>

      {saved.length > 0 && (
        <ul className="space-y-2">
          {saved.map((i) => {
            const ids = [...excludedIdsOf(i)];
            return (
              <li key={i.id} className="bg-surface-2 rounded-xl pl-3 py-2 flex items-start justify-between gap-2">
                <div className="min-w-0 py-1">
                  <p className="text-sm font-bold text-fg">{i.target}
                    <span className="ml-2 text-xs font-medium text-muted">{i.kind === 'food' ? '食品' : '運動'}・{INSTRUCTED_BY_LABEL[i.by]}</span>
                  </p>
                  <p className="text-xs text-muted leading-relaxed">
                    {ids.length > 0 ? `外れる候補: ${ids.map((id) => nameOf(i.kind, id)).join('、')}` : '今の候補の一覧に当てはまるものはありません'}
                  </p>
                </div>
                <button type="button" onClick={() => instructionList.remove(i.id)} aria-label={`指示を削除: ${i.target}`}
                  className={`shrink-0 min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl text-faint hover:text-danger ${RING}`}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="space-y-3">
        <div className="flex gap-2" role="radiogroup" aria-label="種類">
          {([['food', '食品'], ['exercise', '運動']] as const).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); reset(); }} className={`flex-1 ${chip(kind === k)}`}>{label}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(kind === 'food' ? FOOD_PRESETS : EXERCISE_PRESETS).map((p) => (
            <button key={p} type="button" aria-pressed={target === p} onClick={() => setTarget(p)} className={chip(target === p)}>{p}</button>
          ))}
        </div>
        <div>
          <label htmlFor="instruction-target" className="block text-xs font-bold text-muted mb-1">避ける{kind === 'food' ? '食品' : '運動'}</label>
          <input id="instruction-target" value={target} maxLength={100} onChange={(e) => setTarget(e.target.value)} autoComplete="off"
            placeholder={kind === 'food' ? '例：グレープフルーツ' : '例：激しい運動'}
            className="w-full px-3 py-2.5 rounded-xl border border-line-strong bg-surface-2 text-fg text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" />
        </div>

        {text !== '' && (
          <div className="text-xs text-muted leading-relaxed space-y-2">
            {matched.size > 0
              ? <p data-testid="instruction-match">外れる候補: {[...matched].map((id) => nameOf(kind, id)).join('、')}</p>
              : <p role="status" className="text-warning">この言葉に当てはまる候補を見つけられませんでした。避けるべきものが下の一覧にあれば選んでください。わからないときは医師・薬剤師に確認してください。</p>}
            {!noMatch && (
              <button type="button" aria-expanded={showAll} onClick={() => setShowAll((v) => !v)} className={`min-h-11 underline underline-offset-2 rounded ${RING}`}>
                {showAll ? '一覧を閉じる' : 'ほかにも外すものを選ぶ'}
              </button>
            )}
            {(noMatch || showAll) && (
              <div className="flex flex-wrap gap-1.5">
                {CATALOGUE[kind].filter((c) => !matched.has(c.id)).map((c) => (
                  <button key={c.id} type="button" aria-pressed={picked.includes(c.id)} className={chip(picked.includes(c.id))}
                    onClick={() => setPicked((p) => (p.includes(c.id) ? p.filter((x) => x !== c.id) : [...p, c.id]))}>{c.name}</button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex gap-1.5" role="radiogroup" aria-label="誰の指示か">
          {(Object.keys(INSTRUCTED_BY_LABEL) as InstructedBy[]).map((b) => (
            <button key={b} type="button" role="radio" aria-checked={by === b} onClick={() => setBy(b)} className={`flex-1 ${chip(by === b)}`}>{INSTRUCTED_BY_LABEL[b]}</button>
          ))}
        </div>
        <button type="button" onClick={add} disabled={!text} className={`w-full min-h-12 rounded-xl font-black text-sm bg-brand-strong text-white disabled:opacity-40 ${RING}`}>指示を登録</button>
      </div>
      <MedicalNotice />
    </section>
  );
}
