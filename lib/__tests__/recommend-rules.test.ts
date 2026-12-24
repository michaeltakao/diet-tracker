import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { EXERCISE_CANDIDATES, FOOD_CANDIDATES } from '@/lib/candidates';
import { EXERCISE_PRESETS, FOOD_PRESETS, excludedIdsOf, type InstructedBy, type ItemKind, type UserInstruction } from '@/lib/constraints';
import { ASSERTIVE_WORDING } from '@/lib/medical-notice';
import { recommend, type DaySlot, type RecommendInput } from '@/lib/recommend-rules';
import { buildAffinityModel } from '@/lib/recommend-preference';
import type { FitnessGoal, UserHealthProfile } from '@/lib/types';

const profile = (p: Partial<UserHealthProfile> = {}): UserHealthProfile => ({
  age: 30, healthConditions: [], dietaryRestrictions: [], medications: [], fitnessGoal: 'maintenance', activityLevel: 'moderately_active', ...p,
});
const ins = (target: string, kind: ItemKind, by: InstructedBy = 'doctor', itemIds: string[] = []): UserInstruction =>
  ({ id: `${kind}:${target}`, kind, target, by, itemIds, createdAt: '2026-12-24T00:00:00Z' });
const NONE = buildAffinityModel({ foodHistory: [], workoutHistory: [], feedback: [] });
const input = (p: Partial<RecommendInput> = {}): RecommendInput => ({
  profile: profile(), instructions: [], goals: { calories: 2000, protein: 100, fat: 60, carbs: 250, water: 2000 },
  intake: { calories: 500, protein: 20, macrosComplete: true }, slot: 'noon', affinity: NONE, week: { done: 1, goal: 3 },
  yesterdayCategories: [], usesGym: false, shownToday: [], ...p,
});

describe('recommend — exclusion holds for every instruction', () => {
  // The user's own taste pushes the banned item as hard as the model allows.
  const words: [ItemKind, string][] = [
    ...FOOD_PRESETS.map((w) => ['food', w] as [ItemKind, string]), ...EXERCISE_PRESETS.map((w) => ['exercise', w] as [ItemKind, string]),
    ...FOOD_CANDIDATES.map((c) => ['food', c.name] as [ItemKind, string]), ...EXERCISE_CANDIDATES.map((c) => ['exercise', c.name] as [ItemKind, string]),
  ];
  it.each(words)('%s: %s', (kind, word) => {
    const instruction = ins(word, kind);
    const banned = excludedIdsOf(instruction);
    const all = kind === 'food' ? FOOD_CANDIDATES : EXERCISE_CANDIDATES;
    const affinity = buildAffinityModel({
      foodHistory: [], workoutHistory: [],
      feedback: all.filter((c) => banned.has(c.id)).map((c) => ({ id: c.id, itemType: kind, itemName: c.name, kind: 'favorite', createdAt: '' })),
    });
    for (const slot of ['morning', 'noon', 'evening'] as DaySlot[]) for (const fitnessGoal of ['weight_loss', 'muscle_gain', 'maintenance'] as FitnessGoal[]) {
      const r = recommend(input({ instructions: [instruction], affinity, slot, usesGym: true, profile: profile({ fitnessGoal }) }));
      expect(r.items.filter((i) => i.kind === kind && banned.has(i.id))).toEqual([]);
      const report = r.exclusions.find((e) => e.label === word);
      expect(report?.source).toBe('医師の指示');
      // An alternative is offered, and it is one of the items shown.
      expect(r.items.some((i) => i.id === report?.alternativeId)).toBe(true);
    }
  });

  it('dietary restrictions exclude too (vegetarian gets no chicken)', () => {
    const r = recommend(input({ profile: profile({ dietaryRestrictions: ['ヴィーガン'], fitnessGoal: 'muscle_gain' }) }));
    expect(r.items.filter((i) => i.kind === 'food').map((i) => i.id).filter((id) => /chicken|beef|salmon|egg|milk|cheese|yogurt|ham/.test(id))).toEqual([]);
    expect(r.items.some((i) => i.kind === 'food')).toBe(true);
  });

  it('says so when nothing is left instead of showing a banned item', () => {
    const r = recommend(input({ instructions: [ins('その他', 'food', 'self', FOOD_CANDIDATES.map((c) => c.id))] }));
    expect(r.items.filter((i) => i.kind === 'food')).toEqual([]);
    expect(r.exclusions[0].alternativeName).toBeNull();
  });
});

describe('recommend — drug names never create a restriction', () => {
  it('warfarin alone excludes nothing; the item is only put last and carries a note', () => {
    const p = profile({ medications: ['ワーファリン'] });
    const r = recommend(input({ profile: p }));
    expect(r.excludedCount).toBe(0);
    expect(r.exclusions).toEqual([]);
    expect(r.items.some((i) => i.id === 'natto-rice')).toBe(false);
    const others = FOOD_CANDIDATES.filter((c) => c.id !== 'natto-rice' && c.kind === 'meal').map((c) => c.id);
    const only = recommend(input({ profile: p, instructions: [ins('ほか', 'food', 'self', others)] })).items.find((i) => i.id === 'natto-rice');
    expect(only?.notes.join()).toMatch(/医師・薬剤師に確認してください/);
  });
  it('the module has no network or LLM access', () => {
    for (const f of ['lib/recommend-rules.ts', 'lib/constraints.ts', 'lib/data/recommendations.ts']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/fetch\(|gemini|postJson|\/api\//i);
    }
  });
});

describe('recommend — reasons and picks', () => {
  it('every reason is one sentence without medical assertions', () => {
    for (const goals of [null, input().goals]) for (const calories of [0, 500, 2500]) for (const goal of [null, 3]) {
      for (const i of recommend(input({ goals, intake: { calories, protein: 0, macrosComplete: true }, week: { done: 0, goal } })).items) {
        expect(i.reason.length).toBeGreaterThan(5);
        expect(i.reason).not.toMatch(/。/);
        expect(i.reason).not.toMatch(ASSERTIVE_WORDING);
      }
    }
  });
  it('shows 2 meals, 1 snack and 2 different kinds of exercise', () => {
    const { items } = recommend(input());
    expect(items.map((i) => i.mealKind ?? 'exercise')).toEqual(['meal', 'meal', 'snack', 'exercise', 'exercise']);
    expect(items[3].category).not.toBe(items[4].category);
  });
  it('is deterministic, and refresh offers other items', () => {
    const first = recommend(input());
    expect(recommend(input())).toEqual(first);
    const ids = first.items.map((i) => i.id);
    expect(recommend(input({ shownToday: ids })).items.filter((i) => ids.includes(i.id))).toEqual([]);
  });
  it('does not suggest vigorous exercise first to a sedentary user', () => {
    const r = recommend(input({ profile: profile({ activityLevel: 'sedentary', fitnessGoal: 'weight_loss' }) }));
    expect(r.items.map((i) => i.id)).not.toContain('jogging');
  });
});
