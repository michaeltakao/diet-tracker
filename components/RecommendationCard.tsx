'use client';

/**
 * Recommendations for the current part of the day (lib/recommend-rules.ts).
 * Computed on the device from the fixed catalogue: nothing is sent to an AI.
 * Items are logged as shown when at least half of them was on screen.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import {
  adopt, confirmInstructions, execute, getHealthProfile, getInstructions, getRecommendations,
  markShown, reject, undoExecute, type AccountSyncStatus, type RecBatch, type RecState,
} from '@/lib/data';
import { LIST_EVENT } from '@/lib/data/synced-list';
import type { RecItem } from '@/lib/recommend-rules';
import { getNutritionWarnings, getWorkoutWarnings } from '@/lib/medication-rules';
import { CARD_CLASS } from '@/components/ui/Card';
import { MedicalNotice } from '@/components/MedicalNotice';

const RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]';
const BTN = `min-h-11 px-3 rounded-xl text-xs font-bold ${RING}`;

interface Props {
  /** Called after an item wrote or removed a log entry. */
  onLogged?: () => void;
}

export default function RecommendationCard({ onLogged }: Props) {
  const [status, setStatus] = useState<AccountSyncStatus>('pending');
  const [batch, setBatch] = useState<RecBatch | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [needsInstruction, setNeedsInstruction] = useState(false);

  const load = useCallback((refresh = false) => {
    setBatch(getRecommendations({ refresh }));
    const p = getHealthProfile();
    setWarnings([...new Set([...getNutritionWarnings(p.healthConditions, p.medications), ...getWorkoutWarnings(p.healthConditions, p.medications)])]);
    setNeedsInstruction((p.medications.length > 0 || p.healthConditions.length > 0) && getInstructions().length === 0);
  }, []);

  const confirm = useCallback(async () => {
    const s = await confirmInstructions();
    if (s === 'ready') load();
    setStatus(s);
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async: state is set after the account sync resolves
    void confirm();
  }, [confirm]);

  // Instructions changed (this tab or a finished sync): drop outdated items.
  useEffect(() => {
    if (status !== 'ready') return;
    const onChange = () => load();
    window.addEventListener(LIST_EVENT, onChange);
    return () => window.removeEventListener(LIST_EVENT, onChange);
  }, [status, load]);

  const act = (change: (eventId: string) => RecBatch | null, eventId: string, logs = false) => {
    setBatch(change(eventId));
    if (logs) onLogged?.();
  };

  const section = (kind: RecItem['kind'], title: string) => {
    const items = batch?.items.filter((i) => i.kind === kind) ?? [];
    return (
      <div>
        <h3 className="text-xs font-black text-muted mb-2">{title}</h3>
        {items.length === 0
          ? <p className="text-xs text-muted bg-surface-2 rounded-xl p-3">登録された制限に合う候補がありません。何を選べるかは、医師・薬剤師に確認してください。</p>
          : <ul className="space-y-2">{items.map((i) => (
              <Item key={i.eventId} item={i}
                onShown={() => setBatch(markShown(i.eventId))}
                onAdopt={() => act(adopt, i.eventId)}
                onReject={() => act(reject, i.eventId)}
                onExecute={() => act(execute, i.eventId, true)}
                onUndo={() => act(undoExecute, i.eventId, true)} />
            ))}</ul>}
      </div>
    );
  };

  return (
    <section data-testid="recommendations" data-status={status} className={`${CARD_CLASS} p-4 mb-3`}>
      <div className="flex items-center justify-between mb-2">
        <h2 className="flex items-center gap-2 text-sm font-black text-fg">
          <Sparkles size={15} className="text-ai" aria-hidden="true" /> 今日のおすすめ
        </h2>
        {status === 'ready' && (
          <button type="button" onClick={() => load(true)} className={`${BTN} inline-flex items-center gap-1.5 bg-surface-2 text-muted hover:bg-line`}>
            <RefreshCw size={12} aria-hidden="true" /> 別の候補
          </button>
        )}
      </div>

      {status === 'pending' && <p role="status" className="text-xs text-muted py-3">登録された指示を確認しています…</p>}
      {status === 'blocked' && (
        <div role="alert" className="text-xs text-muted bg-surface-2 rounded-xl p-3 leading-relaxed">
          <p>登録された指示を読み込めないため、おすすめを表示していません。通信できる場所でもう一度お試しください。</p>
          <button type="button" onClick={() => { setStatus('pending'); void confirm(); }} className={`${BTN} mt-2 bg-card border border-line text-fg`}>もう一度読み込む</button>
        </div>
      )}

      {status === 'ready' && batch && (
        <div className="space-y-4">
          {warnings.length > 0 && (
            <div data-testid="rec-warnings" className="bg-warning-soft border border-warning/30 rounded-xl px-3 py-2.5 space-y-1">
              {warnings.map((w) => (
                <p key={w} className="text-xs text-warning leading-relaxed flex gap-1.5"><AlertTriangle size={12} className="shrink-0 mt-0.5" aria-hidden="true" />{w}</p>
              ))}
            </div>
          )}
          {needsInstruction && (
            <p className="text-xs text-muted bg-surface-2 rounded-xl p-3 leading-relaxed">
              避ける食品・運動がまだ登録されていません。医師・薬剤師に確認し、
              <Link href="/settings#instructions" className="font-bold underline underline-offset-2">設定で登録</Link>すると、おすすめから外れます。
            </p>
          )}
          {batch.exclusions.length > 0 && (
            <ul data-testid="rec-exclusions" className="space-y-1.5">
              {batch.exclusions.map((e) => (
                <li key={`${e.kind}:${e.label}:${e.source}`} className="text-xs text-muted leading-relaxed flex gap-1.5">
                  <ShieldCheck size={13} className="shrink-0 mt-0.5 text-success" aria-hidden="true" />
                  <span>「{e.label}」（{e.source}）により<b className="text-fg">{e.removedName}</b>{e.removedCount > 1 ? 'など' : ''}を外しました。
                    {e.alternativeName ? <>代わりの候補：<b className="text-fg">{e.alternativeName}</b></> : '代わりの候補はありません。'}</span>
                </li>
              ))}
            </ul>
          )}
          {section('food', '食事')}
          {section('exercise', '運動')}
        </div>
      )}
      <MedicalNotice className="mt-3" />
    </section>
  );
}

interface ItemProps {
  item: RecItem & RecState;
  onShown: () => void;
  onAdopt: () => void;
  onReject: () => void;
  onExecute: () => void;
  onUndo: () => void;
}

function Item({ item, onShown, onAdopt, onReject, onExecute, onUndo }: ItemProps) {
  const ref = useRef<HTMLLIElement>(null);
  const shown = useRef(onShown);
  useEffect(() => { shown.current = onShown; });

  const seen = item.shownAt !== null;
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.intersectionRatio >= 0.5)) { io.disconnect(); shown.current(); }
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  const done = item.executedAt !== null;
  return (
    <li ref={ref} data-testid="rec-item" data-item={item.id} className={`bg-surface-2 rounded-xl px-3 py-2.5 ${item.rejectedAt ? 'opacity-60' : ''}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold text-fg">{item.name}</span>
        {item.kcal !== undefined && <span className="text-xs font-semibold text-muted shrink-0 tabular-nums">{item.kcal} kcal</span>}
      </div>
      <p className="text-xs text-muted">{item.detail}{item.saltG !== undefined ? `・食塩 ${item.saltG} g` : ''}</p>
      <p data-testid="rec-reason" className="text-xs text-fg mt-1 leading-relaxed">{item.reason}</p>
      {item.notes.map((n) => <p key={n} className="text-xs text-warning mt-1 leading-relaxed">{n}</p>)}
      <div className="flex flex-wrap gap-1.5 mt-2">
        {done ? (
          <>
            <span role="status" className="inline-flex items-center gap-1 min-h-11 text-xs font-bold text-success"><Check size={14} aria-hidden="true" />記録しました</span>
            <button type="button" onClick={onUndo} className={`${BTN} text-muted underline underline-offset-2`}>取り消す</button>
          </>
        ) : item.rejectedAt ? (
          <span role="status" className="inline-flex items-center min-h-11 text-xs text-muted">次から出にくくします</span>
        ) : (
          <>
            <button type="button" onClick={onAdopt} aria-pressed={item.adoptedAt !== null}
              className={`${BTN} ${item.adoptedAt ? 'bg-brand-100 dark:bg-brand-900/40 text-fg' : 'bg-card border border-line text-fg'}`}>{item.adoptedAt ? '✓ これにする' : 'これにする'}</button>
            <button type="button" onClick={onExecute} className={`${BTN} bg-brand-strong text-white`}>{item.kind === 'food' ? '食べた（記録）' : 'やった（記録）'}</button>
            <button type="button" onClick={onReject} className={`${BTN} text-muted`}>興味なし</button>
          </>
        )}
      </div>
    </li>
  );
}
