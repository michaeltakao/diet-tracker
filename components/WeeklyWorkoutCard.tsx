'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { currentWeeklyGoal, getAllWorkoutEntries, getStreak, setWeeklyGoal, workoutDaysThisWeek } from '@/lib/data';
import { LIST_EVENT } from '@/lib/data/synced-list';
import { useLanguage } from '@/contexts/LanguageContext';

const RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]';

interface Props {
  /** Change this value to re-read after a workout was logged or deleted. */
  version?: unknown;
  /** 'link' = one row for the home screen; 'edit' = with the goal picker. */
  mode: 'link' | 'edit';
}

/** Workout days this week against the weekly goal, and the logging streak. */
export function WeeklyWorkoutCard({ version, mode }: Props) {
  const { lang } = useLanguage();
  const en = lang === 'en';
  const [state, setState] = useState<{ done: number; goal: number | null; streak: number } | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(() => setState({
    done: workoutDaysThisWeek(getAllWorkoutEntries()), goal: currentWeeklyGoal(), streak: getStreak(),
  }), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe client-only data load on mount
    load();
    window.addEventListener(LIST_EVENT, load);
    return () => window.removeEventListener(LIST_EVENT, load);
  }, [load, version]);

  if (!state) return null;
  const { done, goal, streak } = state;
  const picking = mode === 'edit' && (editing || goal === null);
  const body = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold text-fg">{en ? 'Workouts this week' : '今週の運動'}</span>
        <span data-testid="week-progress" className="text-sm font-black text-fg tabular-nums">
          {goal === null ? (en ? `${done} days` : `${done}日`) : (en ? `${done} / ${goal} days` : `${done} / ${goal}日`)}
        </span>
      </div>
      {goal !== null && (
        <div className="flex gap-1 mt-2" aria-hidden="true">
          {Array.from({ length: goal }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < done ? 'bg-brand-500' : 'bg-line'}`} />)}
        </div>
      )}
      <p data-testid="streak" className="text-xs text-muted mt-2">
        {en ? `Logging streak: ${streak} days` : `食事・運動・体重の連続記録：${streak}日`}
        {goal !== null && done >= goal ? (en ? ' · goal reached' : '・今週の目標を達成しました') : ''}
      </p>
    </>
  );

  if (mode === 'link') {
    return <Link href="/workout" className={`block bg-card rounded-2xl shadow-card border border-line px-4 py-3 mb-3 ${RING}`}>{body}</Link>;
  }
  return (
    <section className="bg-card rounded-2xl shadow-card border border-line px-4 py-3 mb-4">
      {body}
      {picking ? (
        <div className="mt-3">
          <p className="text-xs font-bold text-muted mb-1.5">{en ? 'Weekly goal (days)' : '1週間に何日運動しますか'}</p>
          <div className="flex gap-1.5" role="radiogroup" aria-label={en ? 'Weekly goal' : '週の目標日数'}>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={goal === n} onClick={() => { setWeeklyGoal(n); setEditing(false); load(); }}
                className={`flex-1 min-h-11 rounded-xl text-sm font-bold ${RING} ${goal === n ? 'bg-brand-strong text-white' : 'bg-surface-2 text-muted hover:bg-line'}`}>{n}</button>
            ))}
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className={`min-h-11 text-xs text-muted underline underline-offset-2 rounded ${RING}`}>{en ? 'Change goal' : '目標を変える'}</button>
      )}
    </section>
  );
}
