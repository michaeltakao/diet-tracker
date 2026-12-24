/**
 * Recommendations shown on this device and what the user did with them.
 *
 * One batch = one set of items computed for a day, a part of the day and the
 * current instructions. The batch is kept so that re-opening the app does not
 * count the same items as shown again. One log row per item (`rec_events`,
 * migration 033) moves shown → adopted → executed, or shown → rejected.
 *
 * Definitions (used by docs/trial/trial-metrics.sql):
 *   shown    — at least half of the item was on screen once
 *   adopted  — the user tapped 「これにする」, or logged the item directly
 *   executed — the user tapped 「食べた」 / 「やった」, which also writes the log entry
 */
import type { RecItem, RuleRecommendation, DaySlot } from '@/lib/recommend-rules';
import { recommend, REC_VERSION, daySlot } from '@/lib/recommend-rules';
import { buildAffinityModel } from '@/lib/recommend-preference';
import { getAppData, safeSetItem } from '@/lib/storage';
import { nowJstTime, shiftDate, todayJst } from '@/lib/format-date';
import { guessSlotForTime } from '@/lib/meal-slots';
import { sumIntake } from '@/lib/macros';
import { getHealthProfile } from './health-profile';
import { getInstructions } from './instructions';
import { getRealGoals } from './profile';
import { currentWeeklyGoal, workoutDaysThisWeek } from './workout-plan';
import { addFoodEntry, removeFoodEntry } from './food';
import { addWorkoutEntry, removeWorkoutEntry } from './workout';
import { addRecommendationFeedback } from './recommendation-feedback';
import { write as outboxWrite, type RowFor } from './outbox';

export const REC_KEY = 'diet-tracker-recommendations-v1';

export interface RecState {
  /** rec_events row id. */
  eventId: string;
  shownAt: string | null;
  adoptedAt: string | null;
  rejectedAt: string | null;
  executedAt: string | null;
  /** Log entry written by "executed", so it can be undone. Never sent. */
  logId: string | null;
}

export interface RecBatch extends Omit<RuleRecommendation, 'items'> {
  id: string;
  key: string;
  date: string;
  slot: DaySlot;
  items: (RecItem & RecState)[];
}

interface Stored { batch: RecBatch | null; shown: { date: string; ids: string[] } }

function read(): Stored {
  const empty: Stored = { batch: null, shown: { date: '', ids: [] } };
  if (typeof window === 'undefined') return empty;
  try {
    return { ...empty, ...(JSON.parse(localStorage.getItem(REC_KEY) ?? '{}') as Partial<Stored>) };
  } catch {
    return empty;
  }
}

/** Everything that must force a new batch when it changes. */
function batchKey(date: string, slot: DaySlot): string {
  const p = getHealthProfile();
  return JSON.stringify([REC_VERSION, date, slot, getRealGoals() !== null, p.dietaryRestrictions, p.healthConditions, p.medications,
    getInstructions().map((i) => [i.kind, i.target, i.by, i.itemIds])]);
}

/**
 * The current batch; computes a new one when the day, the part of the day or
 * any instruction changed, or when `refresh` is set.
 */
export function getRecommendations(opts: { refresh?: boolean; now?: number } = {}): RecBatch {
  const now = opts.now ?? Date.now();
  const date = todayJst();
  const slot = daySlot(nowJstTime(now));
  const key = batchKey(date, slot);
  const stored = read();
  if (!opts.refresh && stored.batch?.key === key) return stored.batch;

  const data = getAppData();
  const intake = sumIntake(data.foodEntries.filter((e) => e.date === date));
  const yesterday = shiftDate(date, -1);
  const shownIds = stored.shown.date === date ? stored.shown.ids : [];
  const result = recommend({
    profile: getHealthProfile(),
    instructions: getInstructions(),
    goals: getRealGoals(),
    intake: { calories: intake.calories, protein: intake.protein, macrosComplete: intake.kcalOnlyCount === 0 },
    slot,
    affinity: buildAffinityModel({
      foodHistory: data.foodEntries.map((e) => e.name),
      workoutHistory: data.workoutEntries.map((e) => ({ name: e.name, category: e.category })),
      feedback: data.recommendationFeedback,
    }),
    week: { done: workoutDaysThisWeek(data.workoutEntries, date), goal: currentWeeklyGoal() },
    yesterdayCategories: data.workoutEntries.filter((e) => e.date === yesterday).map((e) => e.category),
    usesGym: data.workoutEntries.some((e) => (e.weight ?? 0) > 0),
    shownToday: opts.refresh ? shownIds : [],
  });
  const batch: RecBatch = {
    ...result, id: crypto.randomUUID(), key, date, slot,
    items: result.items.map((i) => ({ ...i, eventId: crypto.randomUUID(), shownAt: null, adoptedAt: null, rejectedAt: null, executedAt: null, logId: null })),
  };
  safeSetItem(REC_KEY, JSON.stringify({ batch, shown: { date, ids: shownIds } }));
  return batch;
}

/** rec_events row. Deliberately has no instruction text, drug or condition. */
export function recEventRow(batch: RecBatch, index: number): RowFor<'rec_events'> {
  const i = batch.items[index];
  return {
    id: i.eventId,
    batch_id: batch.id,
    logged_date: batch.date,
    rec_version: REC_VERSION,
    slot: batch.slot,
    item_type: i.kind,
    item_id: i.id,
    item_name: i.name,
    position: index + 1,
    is_alternative: batch.exclusions.some((e) => e.kind === i.kind && e.alternativeId === i.id),
    excluded_count: batch.excludedCount,
    shown_at: i.shownAt ?? new Date().toISOString(),
    adopted_at: i.adoptedAt,
    rejected_at: i.rejectedAt,
    executed_at: i.executedAt,
  };
}

/** Change one item of the stored batch and queue its log row. */
function update(eventId: string, change: (i: RecItem & RecState) => Partial<RecState> | null): RecBatch | null {
  const stored = read();
  const batch = stored.batch;
  const index = batch?.items.findIndex((i) => i.eventId === eventId) ?? -1;
  if (!batch || index < 0) return batch;
  const patch = change(batch.items[index]);
  if (!patch) return batch;
  const items = batch.items.map((i, n) => (n === index ? { ...i, ...patch } : i));
  const next: RecBatch = { ...batch, items };
  const ids = stored.shown.date === batch.date ? stored.shown.ids : [];
  safeSetItem(REC_KEY, JSON.stringify({ batch: next, shown: { date: batch.date, ids: [...new Set([...ids, items[index].id])] } }));
  void outboxWrite({ kind: 'upsert', table: 'rec_events', row: recEventRow(next, index), onConflict: 'id' });
  return next;
}

const stamp = (): string => new Date().toISOString();

export const markShown = (eventId: string): RecBatch | null =>
  update(eventId, (i) => (i.shownAt ? null : { shownAt: stamp() }));

/** Every action implies the item was seen. */
const seenAt = (i: RecState): Pick<RecState, 'shownAt'> => ({ shownAt: i.shownAt ?? stamp() });

function feedback(i: RecItem, kind: 'accept' | 'reject'): void {
  addRecommendationFeedback({
    id: crypto.randomUUID(), itemType: i.kind, itemName: i.name, kind, createdAt: stamp(),
    ...(i.category ? { category: i.category } : {}),
  });
}

export function adopt(eventId: string): RecBatch | null {
  return update(eventId, (i) => {
    if (i.adoptedAt) return null;
    feedback(i, 'accept');
    return { ...seenAt(i), adoptedAt: stamp(), rejectedAt: null };
  });
}

export function reject(eventId: string): RecBatch | null {
  return update(eventId, (i) => {
    if (i.rejectedAt || i.executedAt) return null;
    feedback(i, 'reject');
    return { ...seenAt(i), rejectedAt: stamp(), adoptedAt: null };
  });
}

/**
 * Log the item as eaten / done. Foods are logged as kcal only: the catalogue
 * has no fat or carbohydrate values, and a partial P/F/C would read as measured.
 */
export function execute(eventId: string): RecBatch | null {
  return update(eventId, (i) => {
    if (i.executedAt) return null;
    const at = stamp();
    const id = crypto.randomUUID();
    if (i.kind === 'food') {
      void addFoodEntry({
        id, date: todayJst(), name: i.name, mealType: i.mealKind === 'snack' ? 'snack' : guessSlotForTime(nowJstTime()),
        calories: i.kcal ?? 0, protein: 0, fat: 0, carbs: 0, macrosEntered: false, addedAt: at, source: 'manual',
      });
    } else {
      void addWorkoutEntry({ id, date: todayJst(), name: i.name, category: i.category ?? 'other', duration: i.minutes, addedAt: at });
    }
    if (!i.adoptedAt) feedback(i, 'accept');
    return { ...seenAt(i), adoptedAt: i.adoptedAt ?? at, rejectedAt: null, executedAt: at, logId: id };
  });
}

/** Undo "executed": removes the log entry it wrote. The adoption stays. */
export function undoExecute(eventId: string): RecBatch | null {
  return update(eventId, (i) => {
    if (!i.executedAt) return null;
    if (i.logId) void (i.kind === 'food' ? removeFoodEntry(i.logId) : removeWorkoutEntry(i.logId));
    return { executedAt: null, logId: null };
  });
}
