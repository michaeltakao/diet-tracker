/**
 * Rule-based recommender over the fixed catalogue (lib/candidates.ts).
 * Pure and deterministic; no LLM and no network, so drug and condition names
 * never leave the device.
 *
 * 1. Exclude — anything matching a registered instruction or dietary
 *    restriction is removed before scoring, so no score can bring it back.
 * 2. Score —
 *      food:     −|kcal − K|/K − ½·|protein − P|/P + ¼·clip(affinity, ±2)
 *                − 5·shownToday − 10·needsConfirmation
 *      exercise: goal match + ¼·clip(affinity, ±2) − penalties (gym,
 *                vigorous for low activity, same kind as yesterday, shownToday)
 *    K, P = what is left of today's goals ÷ main meals left (snack: 10 %).
 *    The weights are design assumptions, not fitted values.
 * 3. Pick — 2 meals + 1 snack, 2 exercises of different kinds.
 * 4. Alternatives — for each instruction, the best-scoring item it removed
 *    is paired with the closest item actually shown.
 *
 * "needsConfirmation" = the general medication / condition notes
 * (screenFood). They never exclude: the item goes to the back of the queue
 * and, if shown, carries the "ask your doctor or pharmacist" line.
 */
import { EXERCISE_CANDIDATES, FOOD_CANDIDATES, nutritionOf, type ExerciseCandidate, type FoodCandidate } from '@/lib/candidates';
import { buildExclusions, VIGOROUS_METS, type Exclusion, type ItemKind, type UserInstruction } from '@/lib/constraints';
import { exerciseFeatures, foodFeatures, type AffinityModel } from '@/lib/recommend-preference';
import { screenFood } from '@/lib/recommend-safety';
import type { DailyGoals, UserHealthProfile } from '@/lib/types';

/** Bump when rules, weights or the catalogue change; stored with every log row. */
export const REC_VERSION = 'rules-1';

export type DaySlot = 'morning' | 'noon' | 'evening';

/** @param hhmm JST time "HH:MM" */
export function daySlot(hhmm: string): DaySlot {
  return hhmm < '10:30' ? 'morning' : hhmm < '15:00' ? 'noon' : 'evening';
}
const MEALS_LEFT: Readonly<Record<DaySlot, number>> = { morning: 3, noon: 2, evening: 1 };

export interface RecommendInput {
  profile: UserHealthProfile;
  instructions: readonly UserInstruction[];
  goals: DailyGoals | null;
  intake: { calories: number; protein: number; macrosComplete: boolean };
  slot: DaySlot;
  affinity: AffinityModel;
  /** Workout days this week, the weekly goal (null = not set). */
  week: { done: number; goal: number | null };
  yesterdayCategories: readonly string[];
  usesGym: boolean;
  /** Catalogue ids already shown today: offered again only if nothing else fits. */
  shownToday: readonly string[];
}

export interface RecItem {
  kind: ItemKind;
  id: string;
  name: string;
  /** Portion, or duration for an exercise. */
  detail: string;
  reason: string;
  /** Lines to confirm with a doctor / pharmacist. */
  notes: string[];
  kcal?: number;
  proteinG?: number;
  saltG?: number;
  mealKind?: 'meal' | 'snack';
  category?: ExerciseCandidate['category'];
  minutes?: number;
}

export interface ExclusionReport {
  kind: ItemKind;
  label: string;
  source: string;
  removedName: string;
  /** Catalogue items this entry removes. */
  removedCount: number;
  /** Closest shown item, or null when nothing of this kind is left. */
  alternativeId: string | null;
  alternativeName: string | null;
}

export interface RuleRecommendation {
  items: RecItem[];
  exclusions: ExclusionReport[];
  excludedCount: number;
}

const clip = (x: number, m: number): number => Math.max(-m, Math.min(m, x));

function affinityOf(features: readonly string[], model: AffinityModel): number {
  if (features.length === 0) return 0;
  return clip(features.reduce((s, f) => s + (model.weights.get(f) ?? 0), 0) / features.length, 2) / 4;
}

interface Scored<C> { c: C; score: number }

function rank<C extends { id: string }>(all: readonly C[], score: (c: C) => number): Scored<C>[] {
  return all.map((c, i) => ({ c, i, score: score(c) }))
    .sort((a, b) => b.score - a.score || a.i - b.i);
}

const allowed = <C extends { id: string }>(ranked: readonly Scored<C>[], ex: readonly Exclusion[]): C[] =>
  ranked.filter(({ c }) => !ex.some((e) => e.ids.has(c.id))).map(({ c }) => c);

function reports<C extends { id: string; name: string }>(
  kind: ItemKind, ranked: readonly Scored<C>[], ex: readonly Exclusion[], shown: readonly C[],
  distance: (a: C, b: C) => number,
): ExclusionReport[] {
  return ex.flatMap((e) => {
    const removed = ranked.find(({ c }) => e.ids.has(c.id))?.c;
    if (!removed) return [];
    const alt = [...shown].sort((a, b) => distance(removed, a) - distance(removed, b))[0] ?? null;
    return [{ kind, label: e.label, source: e.source, removedName: removed.name, removedCount: ranked.filter(({ c }) => e.ids.has(c.id)).length, alternativeId: alt?.id ?? null, alternativeName: alt?.name ?? null }];
  });
}

export function recommend(input: RecommendInput): RuleRecommendation {
  const { profile, goals, intake, slot, affinity, week } = input;
  const seen = new Set(input.shownToday);

  // ── Food ──
  const foodEx = buildExclusions('food', input.instructions, profile.dietaryRestrictions);
  const left = goals ? Math.round(goals.calories - intake.calories) : null;
  const proteinLeft = goals && intake.macrosComplete ? goals.protein - intake.protein : null;
  const target = (c: FoodCandidate): { k: number; p: number } => {
    const share = c.kind === 'snack' ? 0.1 : 1 / MEALS_LEFT[slot];
    return {
      k: Math.max(80, c.kind === 'snack' ? (goals?.calories ?? 1500) * share : (left ?? 500 / share) * share),
      p: Math.max(5, (proteinLeft ?? (c.kind === 'snack' ? 80 : 20 / share)) * share),
    };
  };
  const notesOf = (c: FoodCandidate): string[] => [...new Set([c.name, ...c.tags].flatMap((t) => screenFood(t, profile).notes.map((n) => n.message)))];
  const rankedFood = rank(FOOD_CANDIDATES, (c) => {
    const n = nutritionOf(c);
    const t = target(c);
    return -Math.abs(n.kcal - t.k) / t.k - 0.5 * Math.min(2, Math.abs(n.proteinG - t.p) / t.p)
      + affinityOf(foodFeatures(c.name), affinity) - (seen.has(c.id) ? 5 : 0) - (notesOf(c).length > 0 ? 10 : 0);
  });
  const okFood = allowed(rankedFood, foodEx);
  const foods = [...okFood.filter((c) => c.kind === 'meal').slice(0, 2), ...okFood.filter((c) => c.kind === 'snack').slice(0, 1)];

  const foodItem = (c: FoodCandidate): RecItem => {
    const n = nutritionOf(c);
    const reason = left === null
      ? `${c.prepMin <= 5 ? '5分以内' : `${c.prepMin}分ほど`}で用意でき、たんぱく質を${n.proteinG} gとれます`
      : left <= 0
        ? `今日の目標カロリーに達しているため、${n.kcal} kcalの候補を選びました`
        : c.kind === 'snack'
          ? `間食の目安（1日の1割）に近い${n.kcal} kcalです`
          : `今日の残り${left.toLocaleString()} kcalのうち${n.kcal} kcalで、たんぱく質を${n.proteinG} gとれます`;
    return { kind: 'food', id: c.id, name: c.name, detail: c.portion, reason, notes: notesOf(c), kcal: n.kcal, proteinG: n.proteinG, saltG: n.saltG, mealKind: c.kind };
  };

  // ── Exercise ──
  const exEx = buildExclusions('exercise', input.instructions, []);
  const wanted: Partial<Record<ExerciseCandidate['category'], number>> =
    profile.fitnessGoal === 'muscle_gain' ? { strength: 1 }
    : profile.fitnessGoal === 'flexibility' ? { flexibility: 1 }
    : profile.fitnessGoal === 'maintenance' ? { cardio: 0.5, strength: 0.5 }
    : { cardio: 1 };
  const lowActivity = profile.activityLevel === 'sedentary' || profile.activityLevel === 'lightly_active';
  const rankedEx = rank(EXERCISE_CANDIDATES, (c) =>
    (wanted[c.category] ?? 0) + affinityOf(exerciseFeatures(c.name, c.category), affinity)
    - (c.needsGym && !input.usesGym ? 0.6 : 0)
    - (c.mets >= VIGOROUS_METS ? (lowActivity ? 1.5 : 0.3) : 0)
    - (input.yesterdayCategories.includes(c.category) ? 0.7 : 0)
    - (seen.has(c.id) ? 5 : 0));
  const okEx = allowed(rankedEx, exEx);
  const first = okEx[0];
  const second = okEx.find((c) => c.category !== first?.category) ?? okEx[1];
  const exercises = [first, second].filter((c): c is ExerciseCandidate => c !== undefined);

  const exerciseItem = (c: ExerciseCandidate): RecItem => {
    const how = `${c.needsGym ? '' : '道具なしで'}${c.minutes}分`;
    const reason = week.goal !== null && week.done < week.goal
      ? `今週の目標まであと${week.goal - week.done}日なので、${how}でできるものを選びました`
      : input.yesterdayCategories.length > 0 && !input.yesterdayCategories.includes(c.category)
        ? `昨日と違う種類の運動で、${how}でできます`
        : `${how}でできます`;
    return { kind: 'exercise', id: c.id, name: c.name, detail: `${c.minutes}分`, reason, notes: [], category: c.category, minutes: c.minutes };
  };

  const kcal = (c: FoodCandidate) => nutritionOf(c).kcal;
  return {
    items: [...foods.map(foodItem), ...exercises.map(exerciseItem)],
    exclusions: [
      ...reports('food', rankedFood, foodEx, foods, (a, b) => Math.abs(kcal(a) - kcal(b)) + (a.kind === b.kind ? 0 : 1000)),
      ...reports('exercise', rankedEx, exEx, exercises, (a, b) => Math.abs(a.mets - b.mets) + (a.category === b.category ? 0 : 10)),
    ],
    excludedCount: (FOOD_CANDIDATES.length + EXERCISE_CANDIDATES.length) - (okFood.length + okEx.length),
  };
}
