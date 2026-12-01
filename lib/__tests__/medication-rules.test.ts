/** lib/medication-rules.ts — warnings shown on /add and /workout and sent to the AI (ADR-008 P0-7). */
import { describe, expect, it } from 'vitest';
import {
  MEDICATION_RULES, getConditionRules, getMedicationRules,
  getWorkoutWarnings, getNutritionWarnings, buildHealthContextPrompt,
  CKD_FLUID_GUIDANCE, CKD_FLUID_PROMPT, isFluidNeutral,
  ckdProteinCapG, capGoalsForConditions, parseWeightKg,
} from '@/lib/medication-rules';

const names = (meds: string[]) => getMedicationRules(meds).map((r) => r.displayName);

describe('getMedicationRules', () => {
  it('matches by keyword, case-insensitively, either direction', () => {
    expect(names(['ワーファリン錠1mg'])).toEqual(['ワーファリン（抗凝固薬）']);
    expect(names(['WARFARIN'])).toEqual(['ワーファリン（抗凝固薬）']);
    expect(names(['ワーファ'])).toEqual(['ワーファリン（抗凝固薬）']); // partial input
  });
  it('no medications / unknown medication → no rules', () => {
    expect(getMedicationRules([])).toEqual([]);
    expect(getMedicationRules(['ビタミンC'])).toEqual([]);
  });
  it('a blank entry does not match every rule', () => {
    expect(getMedicationRules([''])).toEqual([]);
    expect(getMedicationRules(['  '])).toEqual([]);
    expect(names(['', 'ロキソニン'])).toHaveLength(1);
  });
  it('1–2 character entries are not treated as partial names', () => {
    expect(getMedicationRules(['in'])).toEqual([]);   // inside insulin / warfarin / …
    expect(getMedicationRules(['a'])).toEqual([]);
    expect(getMedicationRules(['ン'])).toEqual([]);
    expect(names(['ARB'])).toHaveLength(1);           // exact short keyword still matches
    expect(names(['ロキソ'])).toHaveLength(1);         // 3-char partial still matches
  });
  it('several medications → each matching rule once', () => {
    const r = getMedicationRules(['ロキソニン', 'アスピリン', 'メトホルミン']);
    expect(r).toHaveLength(2);
    expect(new Set(r).size).toBe(2);
  });
  it('every rule has at least one keyword', () => {
    for (const rule of MEDICATION_RULES) expect(rule.keywords.length).toBeGreaterThan(0);
  });
});

describe('warnings', () => {
  it('condition rules by exact name', () => {
    expect(getConditionRules(['糖尿病']).map((r) => r.condition)).toEqual(['糖尿病']);
    expect(getConditionRules(['糖尿'])).toEqual([]);
  });
  it('workout + nutrition warnings combine condition and medication, deduplicated', () => {
    const w = getWorkoutWarnings(['糖尿病'], ['インスリン']);
    expect(w.length).toBeGreaterThan(0);
    expect(new Set(w).size).toBe(w.length);
    const n = getNutritionWarnings([], ['ワーファリン']);
    expect(n.some((s) => s.includes('納豆'))).toBe(true);
  });
  it('nothing declared → no warnings', () => {
    expect(getWorkoutWarnings([], [])).toEqual([]);
    expect(getNutritionWarnings([], [])).toEqual([]);
  });
});

describe('buildHealthContextPrompt', () => {
  it('empty → empty string', () => {
    expect(buildHealthContextPrompt([], [])).toBe('');
  });
  it('lists conditions, medications and food interactions without the ⚠️ prefix', () => {
    const p = buildHealthContextPrompt(['高血圧'], ['ワーファリン']);
    expect(p).toContain('■ 持病: 高血圧');
    expect(p).toContain('■ 服薬中: ワーファリン');
    expect(p).toContain('[ワーファリン（抗凝固薬）] 食事注意:');
    expect(p).not.toContain('⚠️');
  });
});

describe('CKD fluid policy (neutral: follow doctor)', () => {
  it('injects the fluid instruction into the AI health context for CKD', () => {
    expect(buildHealthContextPrompt(['腎臓病'], [])).toContain(CKD_FLUID_PROMPT);
    expect(buildHealthContextPrompt(['腎臓病', '高血圧'], ['アムロジピン'])).toContain(CKD_FLUID_PROMPT);
  });

  it('adds nothing for users without CKD', () => {
    expect(buildHealthContextPrompt([], [])).toBe('');
    expect(buildHealthContextPrompt(['高血圧'], [])).not.toContain(CKD_FLUID_PROMPT);
  });

  it('no longer tells CKD users to push fluids during workouts', () => {
    const w = getWorkoutWarnings(['腎臓病'], []);
    expect(w.some(x => x.includes('水分補給を徹底'))).toBe(false);
    expect(w).toContain(CKD_FLUID_GUIDANCE);
  });

  it('surfaces the guidance on the nutrition side (/add)', () => {
    expect(getNutritionWarnings(['腎臓病'], [])).toContain(CKD_FLUID_GUIDANCE);
  });

  it('the user-facing text never asks for more or less water', () => {
    expect(CKD_FLUID_GUIDANCE).toContain('主治医の指示に従って');
    expect(CKD_FLUID_GUIDANCE).not.toMatch(/徹底|多め|控え/);
  });
});

describe('isFluidNeutral', () => {
  it('is true only for the CKD chip value', () => {
    expect(isFluidNeutral(['腎臓病'])).toBe(true);
    expect(isFluidNeutral(['高血圧', '腎臓病'])).toBe(true);
    expect(isFluidNeutral(['高血圧'])).toBe(false);
    expect(isFluidNeutral([])).toBe(false);
  });
});

describe('capGoalsForConditions', () => {
  const goals = { calories: 2000, protein: 120, fat: 60, carbs: 250, water: 2000 };

  it('caps protein at floor(0.8 g/kg) for CKD with a known weight', () => {
    const out = capGoalsForConditions(goals, ['腎臓病'], 72);
    expect(out.protein).toBe(57);
    // other macros untouched, input not mutated
    expect({ ...out, protein: 120 }).toEqual(goals);
    expect(goals.protein).toBe(120);
  });

  it('leaves a goal already below the cap unchanged', () => {
    const low = { ...goals, protein: 50 };
    expect(capGoalsForConditions(low, ['腎臓病'], 72)).toBe(low);
  });

  it('is a no-op without weight or without CKD', () => {
    expect(capGoalsForConditions(goals, ['腎臓病'], null)).toBe(goals);
    expect(capGoalsForConditions(goals, ['腎臓病'], undefined)).toBe(goals);
    expect(capGoalsForConditions(goals, ['高血圧'], 72)).toBe(goals);
    expect(capGoalsForConditions(goals, [], 72)).toBe(goals);
  });
});

describe('CKD protein cap', () => {
  it('computes 0.8 g/kg floored, null without a usable weight', () => {
    // floored so the stated cap never exceeds 0.8 g/kg
    expect(ckdProteinCapG(72)).toBe(57); // 57.6
    expect(ckdProteinCapG(52)).toBe(41); // 41.6
    expect(ckdProteinCapG(60)).toBe(48);
    expect(ckdProteinCapG(null)).toBeNull();
    expect(ckdProteinCapG(undefined)).toBeNull();
    expect(ckdProteinCapG(0)).toBeNull();
  });

  it('puts the gram cap into the AI health context when weight is known', () => {
    const ctx = buildHealthContextPrompt(['腎臓病'], [], 72);
    expect(ctx).toContain('タンパク質は1日 57g');
    expect(ctx).toContain('上限を超える摂取を勧めない');
  });

  it('falls back to per-kg wording when weight is unknown', () => {
    const ctx = buildHealthContextPrompt(['腎臓病'], []);
    expect(ctx).toContain('体重1kgあたり0.8g以下');
    expect(ctx).toContain('主治医の指示');
    expect(buildHealthContextPrompt(['腎臓病'], [], null)).toBe(ctx);
  });

  it('adds no protein line for users without CKD', () => {
    expect(buildHealthContextPrompt(['高血圧'], [], 72)).not.toContain('タンパク質');
    expect(buildHealthContextPrompt(['糖尿病'], ['メトホルミン'])).not.toContain('腎臓病のためタンパク質');
  });

  it('parseWeightKg accepts only finite 0 < w < 500', () => {
    expect(parseWeightKg(72)).toBe(72);
    expect(parseWeightKg(72.5)).toBe(72.5);
    for (const bad of [0, -1, 500, 1e9, NaN, Infinity, '72', null, undefined, {}]) {
      expect(parseWeightKg(bad)).toBeNull();
    }
  });
});
