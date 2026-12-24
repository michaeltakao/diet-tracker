/**
 * Deterministic safety gate for the personalized recommender.
 *
 * The LLM is responsible for natural-language generation only. Every
 * safety-relevant decision — which foods are contraindicated, which warnings
 * are mandatory, how far a macro target may be adjusted — is made here by
 * pure, auditable functions grounded in `lib/medication-rules.ts`.
 *
 * This is defense-in-depth: `buildSafetyReport` injects the rules into the
 * prompt so the LLM avoids unsafe suggestions at the source, and
 * `filterRecommendation` re-screens the LLM output so an unsafe suggestion
 * that slips through is still removed before reaching the user.
 *
 * Informational only — not a substitute for medical advice.
 */

import type {
  UserHealthProfile,
  DailyGoals,
  Recommendation,
  RecommendedFood,
  SafetyNote,
} from '@/lib/types';
import {
  getConditionRules,
  getMedicationRules,
  buildHealthContextPrompt,
  isFluidNeutral,
  isProteinCapped,
  CKD_FLUID_GUIDANCE,
  CKD_PROTEIN_G_PER_KG,
  ckdProteinCapG,
} from '@/lib/medication-rules';
import { ASSERTIVE_WORDING, MEDICAL_NOTICE_JA } from '@/lib/medical-notice';
import { normalizeJaText, medicationMatches } from '@/lib/ja-normalize';
import {
  isMinor,
  isSenior,
  estimatedEnergyRequirement,
  SENIOR_PROTEIN_G_PER_KG,
} from '@/lib/nutrition-standards';

/** Mandatory warning shown to every growth-phase (12–17) user. */
export const MINOR_GROWTH_WARNING =
  '成長期のためカロリー制限は推奨されません。バランスの良い食事で必要なエネルギーをしっかり摂りましょう';

// ── Food-level rules ────────────────────────────────────────────────────────

interface FoodRule {
  /** What activates this rule for a given user. */
  trigger:  { kind: 'medication' | 'condition'; keywords: string[]; ref: string };
  /** Substrings of a food name that this rule matches against. */
  terms:    string[];
  /** `contraindicated` ⇒ remove the food entirely; `caution` ⇒ annotate only. */
  severity: 'contraindicated' | 'caution';
  message:  string;
}

/**
 * Hard food↔condition/medication rules. Absolute "禁忌" interactions are
 * `contraindicated`; timing/quantity concerns are `caution`. All entries are
 * grounded in CONDITION_RULES / MEDICATION_RULES in lib/medication-rules.ts.
 */
const FOOD_RULES: FoodRule[] = [
  // ── Medication: absolute contraindications ──
  {
    trigger: { kind: 'medication', keywords: ['ワーファリン', 'ワルファリン', 'warfarin'], ref: 'ワーファリン' },
    terms: ['納豆', 'クロレラ', '青汁'],
    severity: 'contraindicated',
    message: 'ワーファリンを服用中の方は、納豆・クロレラ・青汁について医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'medication', keywords: ['スタチン', 'atorvastatin', 'rosuvastatin', 'クレストール', 'リピトール', 'リバロ', 'メバロチン'], ref: 'スタチン系' },
    terms: ['グレープフルーツ'],
    severity: 'contraindicated',
    message: 'スタチン系の薬を服用中の方は、グレープフルーツについて医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'medication', keywords: ['アムロジピン', 'カルシウム拮抗薬', 'Ca拮抗薬', 'ニフェジピン'], ref: 'Ca拮抗薬' },
    terms: ['グレープフルーツ'],
    severity: 'contraindicated',
    message: 'Ca拮抗薬を服用中の方は、グレープフルーツについて医師・薬剤師に確認してください',
  },
  // ── Medication: timing/quantity cautions ──
  {
    trigger: { kind: 'medication', keywords: ['テトラサイクリン', 'ドキシサイクリン', 'ミノサイクリン'], ref: 'テトラサイクリン系' },
    terms: ['牛乳', 'ヨーグルト', 'チーズ'],
    severity: 'caution',
    message: 'テトラサイクリン系の薬を服用中の方は、乳製品をとる時間について医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'medication', keywords: ['ビスホスホネート', 'アレンドロン', 'リセドロン', 'ボナロン', 'フォサマック', 'アクトネル'], ref: 'ビスホスホネート' },
    terms: ['牛乳', 'カルシウム', 'ジュース'],
    severity: 'caution',
    message: 'ビスホスホネートを服用中の方は、薬を飲む前後の乳製品・カルシウム・ジュースについて医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'medication', keywords: ['レボチロキシン', 'チラーヂン', 'チロナミン'], ref: 'レボチロキシン' },
    terms: ['コーヒー', '牛乳', '大豆', '豆乳', 'プロテイン'],
    severity: 'caution',
    message: 'レボチロキシンを服用中の方は、コーヒー・乳製品・大豆・プロテインをとる時間について医師・薬剤師に確認してください',
  },
  // ── Condition cautions ──
  {
    trigger: { kind: 'condition', keywords: ['腎臓病'], ref: '腎臓病' },
    terms: ['プロテイン', 'ささみ', '鶏むね', 'プロテインバー'],
    severity: 'caution',
    message: '腎臓病のある方は、高タンパクの食品・サプリの量について医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'condition', keywords: ['痛風'], ref: '痛風' },
    terms: ['レバー', 'イワシ', 'アジ', 'エビ', 'ビール', '白子', 'あん肝', 'カツオ'],
    severity: 'caution',
    message: '痛風のある方は、プリン体の多い食品の量について医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'condition', keywords: ['高血圧'], ref: '高血圧' },
    terms: ['ラーメン', 'カップ麺', '漬物', '梅干し', 'ハム', 'ベーコン', 'ウインナー'],
    severity: 'caution',
    message: '高血圧のある方は、塩分の多い食品の量について医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'condition', keywords: ['心臓病'], ref: '心臓病' },
    terms: ['ラーメン', 'カップ麺', '漬物', 'ハム', 'ベーコン'],
    severity: 'caution',
    message: '心臓病のある方は、塩分・脂質の多い食品の量について医師・薬剤師に確認してください',
  },
  {
    trigger: { kind: 'condition', keywords: ['糖尿病'], ref: '糖尿病' },
    terms: ['ケーキ', '菓子パン', 'ジュース', '清涼飲料', 'あんぱん', 'ドーナツ', 'アイス'],
    severity: 'caution',
    message: '糖尿病のある方は、糖質の多い食品の量とタイミングについて医師・薬剤師に確認してください',
  },
];

// ── Food-name matching ──────────────────────────────────────────────────────

/**
 * Spellings that kana normalisation cannot reach (kanji ↔ kana, okurigana,
 * small-tsu). Used ONLY for matching; the prompt ban list in
 * {@link buildSafetyReport} keeps the canonical terms so prompts are unchanged.
 */
export const TERM_VARIANTS: Readonly<Record<string, readonly string[]>> = {
  '鶏むね':   ['鶏胸', 'むね肉'],
  'ささみ':   ['笹身'],
  '納豆':     ['なっとう'],
  '青汁':     ['あおじる'],
  'イワシ':   ['鰯'],
  'アジ':     ['鯵'],
  'エビ':     ['海老'],
  'カツオ':   ['鰹'],
  '梅干し':   ['梅干'],
  '漬物':     ['漬け物'],
  'ドーナツ': ['ドーナッツ'],
  'グレープフルーツ': ['グレフル', 'grapefruit'],
};

/** Normalised match terms per rule (canonical terms + their variants). */
const RULE_MATCH_TERMS: ReadonlyMap<FoodRule, readonly string[]> = new Map(
  FOOD_RULES.map(rule => [
    rule,
    [...new Set(
      rule.terms.flatMap(t => [t, ...(TERM_VARIANTS[t] ?? [])]).map(normalizeJaText),
    )],
  ]),
);

// ── Trigger matching ────────────────────────────────────────────────────────


function ruleApplies(rule: FoodRule, profile: UserHealthProfile): boolean {
  const conditions  = profile.healthConditions ?? [];
  const medications = profile.medications ?? [];
  return rule.trigger.kind === 'medication'
    ? medicationMatches(rule.trigger.keywords, medications)
    : conditions.includes(rule.trigger.keywords[0]);
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Screen a single food name against the user's conditions and medications.
 *
 * Parameters
 * ----------
 * name : food name to screen (Japanese)
 * profile : the user's health profile
 *
 * Returns
 * -------
 * allowed : false iff any matched rule is `contraindicated`
 * notes : all matched safety notes (both contraindicated and caution)
 */
export function screenFood(
  name: string,
  profile: UserHealthProfile,
): { allowed: boolean; notes: SafetyNote[] } {
  const notes: SafetyNote[] = [];
  const normName = normalizeJaText(name);
  for (const rule of FOOD_RULES) {
    if (!ruleApplies(rule, profile)) continue;
    if ((RULE_MATCH_TERMS.get(rule) ?? []).some(term => normName.includes(term))) {
      notes.push({
        severity: rule.severity,
        message:  rule.message,
        source:   rule.trigger.kind,
        ref:      rule.trigger.ref,
      });
    }
  }
  const allowed = !notes.some(n => n.severity === 'contraindicated');
  return { allowed, notes };
}

/**
 * Clamp an LLM-proposed macro target to condition- and age-based bounds.
 *
 * Order of application (precedence encoded by sequence):
 *   1. Minor (12–17) calorie floor at the band's 推定エネルギー必要量 — the LLM
 *      can never push a growth-phase user into a caloric deficit.
 *   2. Senior (65+) protein floor 1.0 g/kg (sarcopenia prevention), applied
 *      BEFORE the CKD cap so that…
 *   3. …the CKD protein ceiling (0.8 g/kg/day, contraindication-grade) always
 *      wins over the senior floor.
 *
 * Returns the (possibly unchanged) macros plus a human-readable record of
 * caps/floors applied.
 */
export function clampMacros(
  adjusted: DailyGoals,
  profile: UserHealthProfile,
  weightKg: number | null,
): { macros: DailyGoals; capsApplied: string[] } {
  const conditions = profile.healthConditions ?? [];
  const capsApplied: string[] = [];
  let macros = { ...adjusted };

  if (isMinor(profile.age)) {
    const eer = estimatedEnergyRequirement(profile.age, profile.sex ?? null, profile.activityLevel);
    if (eer != null && macros.calories < eer) {
      capsApplied.push(`成長期（12〜17歳）: カロリー下限 ${eer}kcal/日（推定エネルギー必要量）を適用`);
      macros = { ...macros, calories: eer };
    }
  }

  if (isSenior(profile.age) && weightKg && weightKg > 0) {
    const floor = Math.round(SENIOR_PROTEIN_G_PER_KG * weightKg);
    if (macros.protein < floor) {
      capsApplied.push(`高齢期（65歳以上）: タンパク質下限 ${floor}g/日（${SENIOR_PROTEIN_G_PER_KG} g/kg・サルコペニア予防）を適用`);
      macros = { ...macros, protein: floor };
    }
  }

  const cap = isProteinCapped(conditions) ? ckdProteinCapG(weightKg) : null;
  if (cap != null) {
    if (macros.protein > cap) {
      capsApplied.push(`腎臓病: タンパク質上限 ${cap}g/日（${CKD_PROTEIN_G_PER_KG} g/kg）を適用`);
      macros = { ...macros, protein: cap };
    }
  }

  return { macros, capsApplied };
}

/**
 * Build the deterministic safety context for a user: text to inject into the
 * LLM prompt, warnings that must always be present, and the absolute set of
 * contraindicated food terms (canonical spellings, used in the prompt; the
 * post-filter in screenFood also matches their kana forms and TERM_VARIANTS).
 */
export function buildSafetyReport(
  profile: UserHealthProfile,
  weightKg: number | null,
): { promptInjection: string; mandatoryWarnings: string[]; contraindicatedTerms: string[] } {
  const conditions  = profile.healthConditions ?? [];
  const medications = profile.medications ?? [];

  // Mandatory warnings — always surfaced regardless of what the LLM returns.
  const condRules = getConditionRules(conditions);
  const medRules  = getMedicationRules(medications);
  const mandatoryWarnings = [...new Set([
    ...condRules.flatMap(r => r.nutritionWarnings),
    ...medRules.flatMap(r => r.foodNotes),
    ...(isMinor(profile.age) ? [MINOR_GROWTH_WARNING] : []),
  ])];

  // Absolute contraindicated terms that apply to this specific user. These are
  // the canonical spellings only (they go into the prompt); the post-filter in
  // screenFood additionally matches kana forms and TERM_VARIANTS.
  const contraindicatedTerms = [...new Set(
    FOOD_RULES
      .filter(rule => rule.severity === 'contraindicated' && ruleApplies(rule, profile))
      .flatMap(rule => rule.terms),
  )];

  // Prompt injection: health context (incl. the CKD protein cap) + ban list.
  const parts: string[] = [];
  const healthCtx = buildHealthContextPrompt(conditions, medications, weightKg);
  if (healthCtx) parts.push(healthCtx);
  if (contraindicatedTerms.length) {
    parts.push(`■ 絶対に推薦してはいけない食品（禁忌）: ${contraindicatedTerms.join('、')}`);
  }
  if (isMinor(profile.age)) {
    parts.push(
      '■ 利用者は成長期（12〜17歳）です。カロリー制限・減量目的の提案は絶対にしないこと。' +
      '推定エネルギー必要量を満たす食事を前提とし、成長に必要なカルシウム・鉄・タンパク質が十分摂れる食品を優先して提案すること',
    );
  }
  if (isSenior(profile.age)) {
    // CKD (contraindication-grade cap) wins over the frailty protein floor —
    // omit the floor phrase entirely so the prompt never self-contradicts.
    // Same for fluids: CKD may need fluid restriction, so the "drink often"
    // nudge is dropped and CKD_FLUID_PROMPT (via healthCtx) governs instead.
    const fluidNeutral = isFluidNeutral(conditions);
    const proteinLine = isProteinCapped(conditions)
      ? ''
      : weightKg && weightKg > 0
        ? `タンパク質は1日 ${Math.round(SENIOR_PROTEIN_G_PER_KG * weightKg)}g（${SENIOR_PROTEIN_G_PER_KG} g/kg）以上を目安にし、`
        : `タンパク質は体重1kgあたり${SENIOR_PROTEIN_G_PER_KG}g以上を目安にし、`;
    parts.push(
      '■ 利用者は65歳以上です。フレイル・サルコペニア予防を最優先すること: ' +
      proteinLine +
      (fluidNeutral ? '' : 'こまめな水分補給を毎回促し（加齢で喉の渇きを感じにくくなるため）、') +
      '噛みやすい・飲み込みやすい調理法（柔らかく煮る等）の選択肢も添えること',
    );
  }

  return { promptInjection: parts.join('\n'), mandatoryWarnings, contraindicatedTerms };
}

/**
 * The safety gate. Takes raw LLM output and returns a recommendation that is
 * guaranteed safe and explainable:
 *   1. contraindicated foods are removed (with a transparency note),
 *   2. caution foods are annotated with safetyNotes,
 *   3. adjustedMacros are clamped to condition caps,
 *   4. mandatory warnings are merged in (so they appear even if the LLM omits them),
 *   5. LLM warnings that assert a medical judgement are replaced by the notice.
 */
export function filterRecommendation(
  raw: Recommendation,
  profile: UserHealthProfile,
  weightKg: number | null,
  /** The user's current water goal (ml). For fluid-neutral users the AI may not move it. */
  currentWaterGoal?: number,
): Recommendation {
  const safeFoods: RecommendedFood[] = [];
  const blockedMessages: string[] = [];

  for (const food of raw.foods ?? []) {
    const { allowed, notes } = screenFood(food.name, profile);
    if (!allowed) {
      const blocking = notes.find(n => n.severity === 'contraindicated');
      blockedMessages.push(
        `AIが提案した「${food.name}」は、${blocking?.ref ?? '健康状態'}との組み合わせを医師・薬剤師に確認していただくため、推薦から除外しました`,
      );
      continue;
    }
    safeFoods.push(notes.length ? { ...food, safetyNotes: notes } : food);
  }

  let adjustedMacros = raw.adjustedMacros;
  let capsApplied: string[] = [];
  if (adjustedMacros) {
    const clamped = clampMacros(adjustedMacros, profile, weightKg);
    adjustedMacros = clamped.macros;
    capsApplied = clamped.capsApplied;
    // CKD: the response schema forces a water number, so pin it back to the
    // user's own goal — the model must never propose a new fluid target.
    if (isFluidNeutral(profile.healthConditions ?? []) && currentWaterGoal != null
        && adjustedMacros.water !== currentWaterGoal) {
      adjustedMacros = { ...adjustedMacros, water: currentWaterGoal };
      capsApplied = [...capsApplied, `水分目標はAIでは変更しません（${CKD_FLUID_GUIDANCE}）`];
    }
  }

  const report = buildSafetyReport(profile, weightKg);
  const warnings = [...new Set([
    ...report.mandatoryWarnings,
    ...blockedMessages,
    // LLM text is not ours to word: an assertive line is shown as the notice.
    ...(raw.warnings ?? []).map(w => (ASSERTIVE_WORDING.test(w) ? MEDICAL_NOTICE_JA : w)),
  ])];

  return {
    ...raw,
    foods:            safeFoods,
    warnings,
    adjustedMacros,
    macroCapsApplied: capsApplied.length ? capsApplied : undefined,
  };
}
