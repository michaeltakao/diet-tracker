/** Wording rule for shown warnings (lib/medical-notice.ts): never assert, always point to a doctor/pharmacist. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  CONDITION_RULES, MEDICATION_RULES, getNutritionWarnings, getWorkoutWarnings,
} from '@/lib/medication-rules';
import { filterRecommendation, screenFood } from '@/lib/recommend-safety';
import { ASSERTIVE_WORDING, MEDICAL_NOTICE_EN, MEDICAL_NOTICE_JA } from '@/lib/medical-notice';
import { translations } from '@/lib/i18n';
import type { Recommendation, UserHealthProfile } from '@/lib/types';

const CONFIRM = /医師・薬剤師に確認してください$/;
/** Symptom lines keep "stop" and send the user to a doctor. */
const SYMPTOM = /医師に相談してください$/;

const conditions = CONDITION_RULES.map((r) => r.condition);
const medications = MEDICATION_RULES.flatMap((r) => r.keywords);
const everything: UserHealthProfile = {
  age: 40, healthConditions: conditions, dietaryRestrictions: [], medications,
  fitnessGoal: 'maintenance', activityLevel: 'moderately_active',
};
/** One food per FOOD_RULES entry (three share グレープフルーツ / 牛乳 / ラーメン). */
const FOODS = ['納豆ごはん', 'グレープフルーツ', '牛乳', 'コーヒー', 'プロテインバー', 'レバー', 'ラーメン', 'ケーキ'];

const rec = (over: Partial<Recommendation>): Recommendation => ({
  foods: [], exercises: [], warnings: [], adjustedMacros: null, generatedAt: '2026-12-24T00:00:00.000Z', ...over,
});

const shown = [
  ...getNutritionWarnings(conditions, medications),
  ...getWorkoutWarnings(conditions, medications),
  ...FOODS.flatMap((f) => screenFood(f, everything).notes.map((n) => n.message)),
];

describe('shown warnings', () => {
  it('covers all 11 food rules', () => {
    const refs = new Set(FOODS.flatMap((f) => screenFood(f, everything).notes.map((n) => n.ref)));
    expect(refs.size).toBe(11);
  });
  it.each([...new Set(shown)])('asserts nothing and asks to confirm: %s', (w) => {
    expect(w).not.toMatch(ASSERTIVE_WORDING);
    expect(CONFIRM.test(w) || SYMPTOM.test(w)).toBe(true);
  });
  it('symptom lines still tell the user to stop', () => {
    expect(getWorkoutWarnings(['心臓病'], []).some((w) => /胸痛.*中断/.test(w))).toBe(true);
  });
  it.each([
    '納豆・クロレラ・青汁は禁忌（大量のビタミンKが薬効を大幅に低下させます）',
    'グレープフルーツは血中濃度を上げます。避けてください',
    '納豆は食べてはいけません',
    '息を止めるValsalva法は禁止',
    '納豆は避けるべきです',
  ])('the pattern catches assertive wording: %s', (w) => {
    expect(w).toMatch(ASSERTIVE_WORDING);
  });
});

describe('food being entered', () => {
  it('納豆ごはん + warfarin → a warning about 納豆', () => {
    const { notes } = screenFood('納豆ごはん', { ...everything, healthConditions: [], medications: ['ワーファリン'] });
    expect(notes.map((n) => n.message)).toEqual([
      'ワーファリンを服用中の方は、納豆・クロレラ・青汁について医師・薬剤師に確認してください',
    ]);
  });
});

describe('recommendation warnings', () => {
  const warfarin = { ...everything, healthConditions: [], medications: ['ワーファリン'] };

  it('a removed food is explained without asserting', () => {
    const out = filterRecommendation(rec({
      foods: [{ name: '納豆ごはん', reason: 'r', calories: 300, macroHighlight: '高タンパク' }],
    }), warfarin, 60);
    expect(out.foods).toEqual([]);
    expect(out.warnings.some((w) => w.includes('納豆ごはん') && w.includes('除外') && w.includes('医師・薬剤師'))).toBe(true);
    for (const w of out.warnings) expect(w).not.toMatch(ASSERTIVE_WORDING);
  });
  it('assertive LLM warnings become the notice, once; others are kept', () => {
    const out = filterRecommendation(rec({
      warnings: ['納豆は禁忌です', '青汁は避けてください', 'よく噛んで食べましょう'],
    }), warfarin, 60);
    expect(out.warnings.filter((w) => w === MEDICAL_NOTICE_JA)).toHaveLength(1);
    expect(out.warnings).toContain('よく噛んで食べましょう');
    for (const w of out.warnings) expect(w).not.toMatch(ASSERTIVE_WORDING);
  });
  it('an LLM warning equal to a static one is shown once', () => {
    const own = getNutritionWarnings([], ['ワーファリン'])[0];
    const out = filterRecommendation(rec({ warnings: [own] }), warfarin, 60);
    expect(out.warnings.filter((w) => w === own)).toHaveLength(1);
  });
});

describe('standing notice', () => {
  const src = (f: string): string => readFileSync(path.join(__dirname, '../..', f), 'utf8');

  it('says to follow the doctor / pharmacist in both languages', () => {
    expect(translations.ja.medicalNotice).toBe(MEDICAL_NOTICE_JA);
    expect(MEDICAL_NOTICE_JA).toContain('医師・薬剤師の指示に従ってください');
    expect(translations.en.medicalNotice).toBe(MEDICAL_NOTICE_EN);
  });
  it('is on the food, workout and recommendation screens', () => {
    expect(src('app/add/page.tsx')).toContain('<MedicalNotice');
    expect(src('app/workout/page.tsx')).toContain('<MedicalNotice');
    expect(src('components/RecommendationCard.tsx')).toContain('{t.medicalNotice}');
  });
});
