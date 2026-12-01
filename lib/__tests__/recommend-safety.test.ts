import { describe, it, expect } from 'vitest';
import {
  screenFood,
  TERM_VARIANTS,
  clampMacros,
  buildSafetyReport,
  filterRecommendation,
  MINOR_GROWTH_WARNING,
} from '@/lib/recommend-safety';
import { normalizeJaText, medicationMatches } from '@/lib/ja-normalize';
import { getMedicationRules } from '@/lib/medication-rules';
import { estimatedEnergyRequirement, SENIOR_PROTEIN_G_PER_KG } from '@/lib/nutrition-standards';
import type {
  UserHealthProfile,
  DailyGoals,
  Recommendation,
  RecommendedFood,
} from '@/lib/types';
// CKD fluid policy constants (kept apart from the imports above to avoid merge churn).
import { CKD_FLUID_GUIDANCE, CKD_FLUID_PROMPT } from '@/lib/medication-rules';

// ── Fixtures ────────────────────────────────────────────────────────────────

function profile(overrides: Partial<UserHealthProfile> = {}): UserHealthProfile {
  return {
    age:                 40,
    healthConditions:    [],
    dietaryRestrictions: [],
    medications:         [],
    fitnessGoal:         'maintenance',
    activityLevel:       'moderately_active',
    ...overrides,
  };
}

const GOALS: DailyGoals = { calories: 2000, protein: 120, fat: 60, carbs: 250, water: 2000 };

function food(name: string, extra: Partial<RecommendedFood> = {}): RecommendedFood {
  return { name, reason: 'r', calories: 200, macroHighlight: '高タンパク', ...extra };
}

function rawRec(overrides: Partial<Recommendation> = {}): Recommendation {
  return {
    foods:          [],
    exercises:      [],
    warnings:       [],
    adjustedMacros: null,
    generatedAt:    '2026-06-03T00:00:00.000Z',
    ...overrides,
  };
}

// ── screenFood ──────────────────────────────────────────────────────────────

describe('screenFood', () => {
  it('blocks 納豆 for a warfarin user (contraindicated)', () => {
    const { allowed, notes } = screenFood('ひきわり納豆', profile({ medications: ['ワーファリン'] }));
    expect(allowed).toBe(false);
    expect(notes.some(n => n.severity === 'contraindicated' && n.ref === 'ワーファリン')).toBe(true);
  });

  it('allows 納豆 for a user not on warfarin', () => {
    const { allowed, notes } = screenFood('ひきわり納豆', profile());
    expect(allowed).toBe(true);
    expect(notes).toHaveLength(0);
  });

  it('blocks グレープフルーツ for a statin user', () => {
    expect(screenFood('グレープフルーツ', profile({ medications: ['リピトール'] })).allowed).toBe(false);
  });

  it('matches medications bidirectionally (substring of profile entry)', () => {
    // user typed a more specific name that contains the rule keyword
    expect(screenFood('グレープフルーツジュース', profile({ medications: ['アムロジピンOD錠'] })).allowed).toBe(false);
  });

  it('flags 牛乳 for a tetracycline user as caution, not a block', () => {
    const { allowed, notes } = screenFood('牛乳', profile({ medications: ['ミノサイクリン'] }));
    expect(allowed).toBe(true);
    expect(notes).toHaveLength(1);
    expect(notes[0].severity).toBe('caution');
  });

  it('returns no notes for an unrelated food', () => {
    const { allowed, notes } = screenFood('鶏むね肉のグリル', profile({ medications: ['ワーファリン'] }));
    expect(allowed).toBe(true);
    expect(notes).toHaveLength(0);
  });
});

// ── Variant matching ────────────────────────────────────────────────────────

describe('normalizeJaText', () => {
  it('maps katakana to hiragana, half-width to full-width, and lower-cases', () => {
    expect(normalizeJaText('ササミ')).toBe('ささみ');
    expect(normalizeJaText('ｴﾋﾞ')).toBe('えび');
    expect(normalizeJaText('ＤＨＡ')).toBe('dha');
    expect(normalizeJaText('ドーナツ')).toBe('どーなつ');
  });

  it('drops whitespace and ・ separators but keeps the long-vowel mark', () => {
    expect(normalizeJaText('グレープ・フルーツ')).toBe(normalizeJaText('グレープフルーツ'));
    expect(normalizeJaText('ナットウ　ご飯')).toBe('なっとうご飯');
    expect(normalizeJaText('ビール')).toBe('びーる');
  });
});

describe('medicationMatches', () => {
  const wf = ['ワーファリン', 'ワルファリン', 'warfarin'];

  it.each(['わーふぁりん', 'ﾜｰﾌｧﾘﾝ', 'ワーファリン錠1mg', 'Warfarin', 'ワルファリン'])('%s matches warfarin', med => {
    expect(medicationMatches(wf, [med])).toBe(true);
  });

  it('ignores medications that normalise to empty (would otherwise match every rule)', () => {
    expect(medicationMatches(wf, ['', ' ', '・'])).toBe(false);
  });

  it('getMedicationRules uses the same normalisation', () => {
    expect(getMedicationRules(['わーふぁりん']).length).toBeGreaterThan(0);
    expect(getMedicationRules(['　'])).toHaveLength(0);
  });
});

describe('screenFood variant matching', () => {
  const ckd   = profile({ healthConditions: ['腎臓病'] });
  const gout  = profile({ healthConditions: ['痛風'] });
  const htn   = profile({ healthConditions: ['高血圧'] });
  const dm    = profile({ healthConditions: ['糖尿病'] });
  const wf    = profile({ medications: ['ワーファリン'] });

  const cases: Array<[string, UserHealthProfile, string]> = [
    ['鶏胸肉のソテー', ckd, '鶏むね → 鶏胸'],
    ['むね肉の唐揚げ', ckd, '鶏むね → むね肉'],
    ['鶏ムネ肉', ckd, '鶏むね via katakana'],
    ['ササミのサラダ', ckd, 'ささみ via katakana'],
    ['笹身の梅肉和え', ckd, 'ささみ → 笹身'],
    ['なっとう巻き', wf, '納豆 → なっとう'],
    ['あおじる', wf, '青汁 → あおじる'],
    ['鰯の梅煮', gout, 'イワシ → 鰯'],
    ['いわしの蒲焼き', gout, 'イワシ via hiragana'],
    ['鯵の南蛮漬け', gout, 'アジ → 鯵'],
    ['海老フライ', gout, 'エビ → 海老'],
    ['えびチリ', gout, 'エビ via hiragana'],
    ['ｴﾋﾞﾌﾗｲ', gout, 'エビ via half-width'],
    ['鰹のたたき', gout, 'カツオ → 鰹'],
    ['梅干入りおにぎり', htn, '梅干し → 梅干'],
    ['漬け物盛り合わせ', htn, '漬物 → 漬け物'],
    ['ドーナッツ', dm, 'ドーナツ → ドーナッツ'],
  ];

  it.each(cases)('%s matches (%s)', (name, prof) => {
    expect(screenFood(name, prof).notes.length).toBeGreaterThan(0);
  });

  it('every TERM_VARIANTS key is a live rule term (a typo would silently drop its variants)', () => {
    const everyone = profile({
      healthConditions: ['腎臓病', '痛風', '高血圧', '心臓病', '糖尿病'],
      medications: ['ワーファリン', 'リピトール', 'アムロジピン'],
    });
    for (const key of Object.keys(TERM_VARIANTS)) {
      expect(screenFood(key, everyone).notes.length, key).toBeGreaterThan(0);
    }
  });

  it.each(['グレフルジュース', 'grapefruit juice', 'グレープ・フルーツ'])(
    'blocks grapefruit spelled %s for a statin user', name => {
      expect(screenFood(name, profile({ medications: ['リピトール'] })).allowed).toBe(false);
    },
  );

  it('blocks 納豆 when warfarin is entered in hiragana', () => {
    expect(screenFood('納豆', profile({ medications: ['わーふぁりん'] })).allowed).toBe(false);
  });

  it('blocks a kana-variant contraindicated food (warfarin + なっとう)', () => {
    expect(screenFood('なっとう', wf).allowed).toBe(false);
  });

  it('does not match a variant when the rule does not apply', () => {
    expect(screenFood('鶏胸肉のソテー', profile()).notes).toHaveLength(0);
  });
});

// ── clampMacros ─────────────────────────────────────────────────────────────

describe('clampMacros', () => {
  it('clamps protein to 0.8 g/kg for a CKD user', () => {
    const adjusted: DailyGoals = { ...GOALS, protein: 120 };
    const { macros, capsApplied } = clampMacros(adjusted, profile({ healthConditions: ['腎臓病'] }), 60);
    expect(macros.protein).toBe(48); // 0.8 * 60
    expect(capsApplied).toHaveLength(1);
  });

  it('leaves protein untouched when already under the cap', () => {
    const adjusted: DailyGoals = { ...GOALS, protein: 40 };
    const { macros, capsApplied } = clampMacros(adjusted, profile({ healthConditions: ['腎臓病'] }), 60);
    expect(macros.protein).toBe(40);
    expect(capsApplied).toHaveLength(0);
  });

  it('does not clamp for a non-CKD user', () => {
    const adjusted: DailyGoals = { ...GOALS, protein: 200 };
    const { macros, capsApplied } = clampMacros(adjusted, profile(), 60);
    expect(macros.protein).toBe(200);
    expect(capsApplied).toHaveLength(0);
  });

  it('cannot clamp without a known weight', () => {
    const adjusted: DailyGoals = { ...GOALS, protein: 200 };
    const { macros, capsApplied } = clampMacros(adjusted, profile({ healthConditions: ['腎臓病'] }), null);
    expect(macros.protein).toBe(200);
    expect(capsApplied).toHaveLength(0);
  });

  // ── Age rules ──

  it('floors a minor’s calories at the band EER (no LLM-imposed deficit)', () => {
    const minor = profile({ age: 15, sex: 'male' });
    const eer = estimatedEnergyRequirement(15, 'male', minor.activityLevel)!;
    const { macros, capsApplied } = clampMacros({ ...GOALS, calories: 1500 }, minor, 60);
    expect(macros.calories).toBe(eer);
    expect(capsApplied.some(c => c.includes('成長期'))).toBe(true);
  });

  it('leaves a minor’s calories untouched when already at/above the EER', () => {
    const minor = profile({ age: 15, sex: 'male' });
    const eer = estimatedEnergyRequirement(15, 'male', minor.activityLevel)!;
    const { macros, capsApplied } = clampMacros({ ...GOALS, calories: eer + 100 }, minor, 60);
    expect(macros.calories).toBe(eer + 100);
    expect(capsApplied).toHaveLength(0);
  });

  it('does not floor calories for adults', () => {
    const { macros, capsApplied } = clampMacros({ ...GOALS, calories: 1500 }, profile({ age: 30 }), 60);
    expect(macros.calories).toBe(1500);
    expect(capsApplied).toHaveLength(0);
  });

  it('floors a senior’s protein at 1.0 g/kg when weight is known', () => {
    const { macros, capsApplied } = clampMacros(
      { ...GOALS, protein: 40 }, profile({ age: 70 }), 60,
    );
    expect(macros.protein).toBe(Math.round(SENIOR_PROTEIN_G_PER_KG * 60)); // 60
    expect(capsApplied.some(c => c.includes('サルコペニア'))).toBe(true);
  });

  it('cannot apply the senior protein floor without a known weight', () => {
    const { macros, capsApplied } = clampMacros({ ...GOALS, protein: 40 }, profile({ age: 70 }), null);
    expect(macros.protein).toBe(40);
    expect(capsApplied).toHaveLength(0);
  });

  it('CKD cap beats the senior protein floor (contraindication precedence)', () => {
    // Senior floor would raise protein to 60 g (1.0 × 60 kg), but the CKD
    // ceiling 48 g (0.8 × 60 kg) must win.
    const { macros, capsApplied } = clampMacros(
      { ...GOALS, protein: 40 },
      profile({ age: 70, healthConditions: ['腎臓病'] }),
      60,
    );
    expect(macros.protein).toBe(48);
    expect(capsApplied.some(c => c.includes('腎臓病'))).toBe(true);
  });
});

// ── buildSafetyReport ───────────────────────────────────────────────────────

describe('buildSafetyReport', () => {
  it('emits mandatory warnings, ban list and prompt text for a warfarin user', () => {
    const report = buildSafetyReport(profile({ medications: ['ワーファリン'] }), 60);
    expect(report.contraindicatedTerms).toEqual(expect.arrayContaining(['納豆', 'クロレラ', '青汁']));
    expect(report.promptInjection).toContain('禁忌');
    expect(report.mandatoryWarnings.length).toBeGreaterThan(0);
  });

  it('is empty for a user with no conditions or medications', () => {
    const report = buildSafetyReport(profile(), 60);
    expect(report.contraindicatedTerms).toHaveLength(0);
    expect(report.mandatoryWarnings).toHaveLength(0);
    expect(report.promptInjection).toBe('');
  });

  it('includes a renal protein cap line for a CKD user with known weight', () => {
    const report = buildSafetyReport(profile({ healthConditions: ['腎臓病'] }), 70);
    expect(report.promptInjection).toContain('56g'); // 0.8 * 70
  });

  // ── Age rules ──

  it('emits the mandatory growth warning and a no-deficit prompt block for minors', () => {
    const report = buildSafetyReport(profile({ age: 14 }), 50);
    expect(report.mandatoryWarnings).toContain(MINOR_GROWTH_WARNING);
    expect(report.promptInjection).toContain('成長期');
    expect(report.promptInjection).toContain('カロリー制限・減量目的の提案は絶対にしないこと');
  });

  it('does not emit the growth warning for adults', () => {
    const report = buildSafetyReport(profile({ age: 18 }), 50);
    expect(report.mandatoryWarnings).not.toContain(MINOR_GROWTH_WARNING);
    expect(report.promptInjection).not.toContain('成長期');
  });

  it('emits the frailty/sarcopenia prompt block with a weight-based protein floor for seniors', () => {
    const report = buildSafetyReport(profile({ age: 70 }), 60);
    expect(report.promptInjection).toContain('フレイル・サルコペニア予防');
    expect(report.promptInjection).toContain('60g'); // 1.0 × 60 kg floor
    expect(report.promptInjection).toContain('水分補給');
  });

  it('falls back to per-kg wording for seniors without a known weight', () => {
    const report = buildSafetyReport(profile({ age: 70 }), null);
    expect(report.promptInjection).toContain('体重1kgあたり');
  });

  it('suppresses the senior protein-floor phrase for a CKD senior (prompt never self-contradicts)', () => {
    const report = buildSafetyReport(profile({ age: 70, healthConditions: ['腎臓病'] }), 60);
    // Frailty guidance still present…
    expect(report.promptInjection).toContain('フレイル・サルコペニア予防');
    // …but no "protein ≥ X" floor phrase, only the CKD ceiling (0.8 × 60 = 48 g).
    expect(report.promptInjection).not.toContain('以上を目安');
    expect(report.promptInjection).toContain('48g');
  });

  it('drops the "drink often" nudge for a CKD senior and defers fluids to the doctor', () => {
    const report = buildSafetyReport(profile({ age: 70, healthConditions: ['腎臓病'] }), 60);
    expect(report.promptInjection).toContain('フレイル・サルコペニア予防');
    expect(report.promptInjection).not.toContain('水分補給を毎回促し');
    expect(report.promptInjection).toContain(CKD_FLUID_PROMPT);
    expect(report.mandatoryWarnings).toContain(CKD_FLUID_GUIDANCE);
  });

  it('emits exactly one CKD protein line (health context only, no duplicate)', () => {
    const report = buildSafetyReport(profile({ age: 70, healthConditions: ['腎臓病'] }), 60);
    const lines = report.promptInjection.split('\n').filter(l => l.includes('腎臓病のためタンパク質'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('48g');
  });

  it('keeps fluid guidance out of non-CKD reports', () => {
    const report = buildSafetyReport(profile({ age: 70, healthConditions: ['高血圧'] }), 60);
    expect(report.promptInjection).not.toContain(CKD_FLUID_PROMPT);
    expect(report.mandatoryWarnings).not.toContain(CKD_FLUID_GUIDANCE);
  });
});

// ── filterRecommendation (the gate) ─────────────────────────────────────────

describe('filterRecommendation', () => {
  it('removes a contraindicated food and records why', () => {
    const raw = rawRec({ foods: [food('納豆ごはん'), food('焼き鮭')] });
    const out = filterRecommendation(raw, profile({ medications: ['ワーファリン'] }), 60);
    expect(out.foods.map(f => f.name)).toEqual(['焼き鮭']);
    expect(out.warnings.some(w => w.includes('納豆ごはん') && w.includes('除外'))).toBe(true);
  });

  it('removes a kana-variant contraindicated food (なっとう) for a warfarin user', () => {
    const raw = rawRec({ foods: [food('なっとうご飯'), food('焼き鮭')] });
    const out = filterRecommendation(raw, profile({ medications: ['ワーファリン'] }), 60);
    expect(out.foods.map(f => f.name)).toEqual(['焼き鮭']);
    expect(out.warnings.some(w => w.includes('なっとうご飯') && w.includes('除外'))).toBe(true);
  });

  it('annotates 鶏胸肉 with the CKD caution', () => {
    const raw = rawRec({ foods: [food('鶏胸肉のグリル')] });
    const out = filterRecommendation(raw, profile({ healthConditions: ['腎臓病'] }), 60);
    expect(out.foods[0].safetyNotes?.[0].ref).toBe('腎臓病');
  });

  it('keeps caution foods but annotates them with safetyNotes', () => {
    const raw = rawRec({ foods: [food('牛乳')] });
    const out = filterRecommendation(raw, profile({ medications: ['ミノサイクリン'] }), 60);
    expect(out.foods).toHaveLength(1);
    expect(out.foods[0].safetyNotes?.[0].severity).toBe('caution');
  });

  it('guarantees mandatory warnings even when the LLM returns none', () => {
    const raw = rawRec({ foods: [food('焼き鮭')], warnings: [] });
    const out = filterRecommendation(raw, profile({ medications: ['ワーファリン'] }), 60);
    expect(out.warnings.length).toBeGreaterThan(0);
  });

  it('clamps adjustedMacros and surfaces the cap for a CKD user', () => {
    const raw = rawRec({ adjustedMacros: { ...GOALS, protein: 150 } });
    const out = filterRecommendation(raw, profile({ healthConditions: ['腎臓病'] }), 50);
    expect(out.adjustedMacros?.protein).toBe(40); // 0.8 * 50
    expect(out.macroCapsApplied?.length).toBeGreaterThan(0);
  });

  it('leaves a healthy user’s recommendation essentially unchanged', () => {
    const raw = rawRec({ foods: [food('焼き鮭'), food('サラダ')], warnings: ['よく噛んで食べましょう'] });
    const out = filterRecommendation(raw, profile(), 60);
    expect(out.foods.map(f => f.name)).toEqual(['焼き鮭', 'サラダ']);
    expect(out.warnings).toEqual(['よく噛んで食べましょう']);
    expect(out.macroCapsApplied).toBeUndefined();
  });

  it('surfaces the growth warning and calorie floor through the gate for a minor', () => {
    const raw = rawRec({ adjustedMacros: { ...GOALS, calories: 1200 } });
    const out = filterRecommendation(raw, profile({ age: 15, sex: 'female' }), 50);
    expect(out.warnings).toContain(MINOR_GROWTH_WARNING);
    expect(out.adjustedMacros!.calories).toBe(
      estimatedEnergyRequirement(15, 'female', 'moderately_active'),
    );
  });

  it('deduplicates warnings that the LLM repeats from the static rules', () => {
    const raw = rawRec({ foods: [], warnings: ['塩分は1日6g未満を目標に'] });
    const out = filterRecommendation(raw, profile({ healthConditions: ['高血圧'] }), 60);
    const occurrences = out.warnings.filter(w => w === '塩分は1日6g未満を目標に').length;
    expect(occurrences).toBe(1);
  });
});

// ── CKD fluid-neutral: AI may not move the water goal ───────────────────────

describe('filterRecommendation — fluid-neutral water goal', () => {
  const macros = { calories: 1800, protein: 40, fat: 50, carbs: 250, water: 2500 };

  it('pins adjustedMacros.water back to the current goal for CKD and says why', () => {
    const out = filterRecommendation(rawRec({ adjustedMacros: macros }), profile({ healthConditions: ['腎臓病'] }), 60, 1500);
    expect(out.adjustedMacros?.water).toBe(1500);
    expect(out.macroCapsApplied?.some(c => c.includes('水分目標はAIでは変更しません'))).toBe(true);
  });

  it('leaves the water proposal alone for non-CKD users', () => {
    const out = filterRecommendation(rawRec({ adjustedMacros: macros }), profile({ healthConditions: ['高血圧'] }), 60, 1500);
    expect(out.adjustedMacros?.water).toBe(2500);
  });

  it('adds no note when the AI kept the current water goal', () => {
    const out = filterRecommendation(rawRec({ adjustedMacros: { ...macros, water: 1500 } }), profile({ healthConditions: ['腎臓病'] }), 60, 1500);
    expect(out.macroCapsApplied?.some(c => c.includes('水分')) ?? false).toBe(false);
  });
});
