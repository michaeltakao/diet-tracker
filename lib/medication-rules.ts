import { medicationMatches } from '@/lib/ja-normalize';

/**
 * Static rules for medication-food interactions and condition-specific
 * workout/nutrition warnings.
 *
 * Sources: general pharmacology and clinical guidelines.
 * This is informational only — not a substitute for medical advice.
 */

// ── Condition-specific rules ────────────────────────────────────────────────

/**
 * CKD fluid policy (2026-11-17, "neutral: follow doctor"). Fluid restriction is
 * common in advanced CKD / dialysis and the app does not know the stage, so it
 * must never push water intake up OR down — only defer to the treating doctor.
 * Shown to users (workout + nutrition warnings) …
 */
export const CKD_FLUID_GUIDANCE =
  '腎臓病のある方は、水分の量について主治医の指示に従ってください。分からないときは医師・薬剤師に確認してください';
/**
 * Conditions under which the app stays fluid-neutral (no water push, no water
 * scoring). Only CKD for now; 心臓病 (heart failure) is a known follow-up.
 */
export const FLUID_NEUTRAL_CONDITIONS: readonly string[] = ['腎臓病'];
export function isFluidNeutral(healthConditions: readonly string[]): boolean {
  return healthConditions.some(c => FLUID_NEUTRAL_CONDITIONS.includes(c));
}
/** … and injected into every AI prompt that carries the health context. */
export const CKD_FLUID_PROMPT =
  '■ 腎臓病のため、水分摂取を増やす・減らす提案はしないこと。水分に触れる場合は「主治医の指示に従う」とだけ述べること';

/**
 * CKD protein policy (2026-11-17). Single source for the renal protein cap —
 * used by recommend's clamp, every AI prompt that carries the health context,
 * and the weekly-report score. Conservative end of the 0.6–0.8 g/kg range.
 */
export const CKD_PROTEIN_G_PER_KG = 0.8;
export function isProteinCapped(healthConditions: readonly string[]): boolean {
  return healthConditions.includes('腎臓病');
}
/**
 * Daily CKD protein cap in grams, or null when body weight is unknown.
 * Floored (not rounded) so the stated cap never exceeds 0.8 g/kg
 * (72 kg → 57 g, not 58 g).
 */
export function ckdProteinCapG(weightKg: number | null | undefined): number | null {
  return weightKg != null && weightKg > 0 ? Math.floor(CKD_PROTEIN_G_PER_KG * weightKg) : null;
}
/**
 * Apply condition-based caps to stored goals at read time (stored data is
 * never rewritten). CKD with a known weight → protein = min(goal, cap);
 * otherwise the goals are returned unchanged (same object).
 */
export function capGoalsForConditions<G extends { protein: number }>(
  goals: G,
  healthConditions: readonly string[],
  weightKg: number | null | undefined,
): G {
  if (!isProteinCapped(healthConditions)) return goals;
  const cap = ckdProteinCapG(weightKg);
  if (cap == null || goals.protein <= cap) return goals;
  return { ...goals, protein: cap };
}
/** Prompt line for the CKD protein cap (weight-specific when known). */
export function ckdProteinPrompt(weightKg: number | null | undefined): string {
  const cap = ckdProteinCapG(weightKg);
  return cap != null
    ? `■ 腎臓病のためタンパク質は1日 ${cap}g（${CKD_PROTEIN_G_PER_KG} g/kg）以下に抑えること。ユーザーの目標値がこれより高くても上限を優先し、上限を超える摂取を勧めないこと`
    : `■ 腎臓病のためタンパク質は体重1kgあたり${CKD_PROTEIN_G_PER_KG}g以下に抑えること（具体量は主治医の指示に従う）。目標値より上限を優先すること`;
}
/** Validate a client-sent body weight: finite, 0 < w < 500 kg, else null. */
export function parseWeightKg(x: unknown): number | null {
  return typeof x === 'number' && Number.isFinite(x) && x > 0 && x < 500 ? x : null;
}

export interface ConditionRule {
  condition: string;
  workoutWarnings: string[];
  nutritionWarnings: string[];
  proteinGuide?: string;
}

export const CONDITION_RULES: ConditionRule[] = [
  {
    condition: '糖尿病',
    workoutWarnings: [
      '糖尿病のある方は、運動前後の血糖値の測り方について医師・薬剤師に確認してください',
      'インスリンを使用中の方は、運動後の低血糖への備えについて医師・薬剤師に確認してください',
      '糖尿病のある方は、低血糖のときの補食について医師・薬剤師に確認してください',
    ],
    nutritionWarnings: [
      '糖尿病のある方は、食事の順番や糖質の量について医師・薬剤師に確認してください',
      'SGLT-2阻害薬を服用中の方は、糖質を減らす食事について医師・薬剤師に確認してください',
    ],
  },
  {
    condition: '高血圧',
    workoutWarnings: [
      '高血圧のある方は、重い物を持ち上げる・保持する運動の強さについて医師・薬剤師に確認してください',
      '高血圧のある方は、力を入れるときの呼吸のしかたについて医師・薬剤師に確認してください',
      'β遮断薬を服用中の方は、運動の強さの目安について医師・薬剤師に確認してください',
    ],
    nutritionWarnings: [
      '高血圧のある方は、塩分の量について医師・薬剤師に確認してください',
      '利尿薬を服用中の方は、カリウムの多い食品（バナナ・アボカド・ほうれん草など）について医師・薬剤師に確認してください',
    ],
  },
  {
    condition: '腎臓病',
    workoutWarnings: [
      '腎臓病のある方は、運動の強さについて医師・薬剤師に確認してください',
      CKD_FLUID_GUIDANCE,
    ],
    nutritionWarnings: [
      '腎臓病のある方は、タンパク質の量について医師・薬剤師に確認してください',
      '腎臓病のある方は、カリウム・リンの多い食品（果物・野菜・乳製品・ナッツなど）について医師・薬剤師に確認してください',
      '腎臓病のある方は、プロテインなどのサプリについて医師・薬剤師に確認してください',
      CKD_FLUID_GUIDANCE,
    ],
    proteinGuide: '0.6〜0.8 g/kg/日',
  },
  {
    condition: '心臓病',
    workoutWarnings: [
      '心臓病のある方は、運動前の心拍数・血圧の測り方について医師・薬剤師に確認してください',
      '胸痛・動悸・呼吸困難が出たら、すぐに運動を中断して安静にし、医師に相談してください',
      '心臓病のある方は、始めてよい運動と、事前の検査について医師・薬剤師に確認してください',
      '心臓病のある方は、ウォームアップ・クールダウンと、強度の上げ方について医師・薬剤師に確認してください',
    ],
    nutritionWarnings: [
      '心臓病のある方は、脂質の種類と量について医師・薬剤師に確認してください',
      '心臓病のある方は、塩分の量について医師・薬剤師に確認してください',
    ],
  },
  {
    condition: '骨粗鬆症',
    workoutWarnings: [
      '骨粗鬆症のある方は、転倒や衝撃のおそれがある運動（急な方向転換、高重量の頭上挙上など）について医師・薬剤師に確認してください',
      '骨粗鬆症のある方は、荷重運動（スクワット・ウォーキングなど）の内容について医師・薬剤師に確認してください',
      'ステロイドを長期に服用中の方は、筋トレの内容について医師・薬剤師に確認してください',
    ],
    nutritionWarnings: [
      '骨粗鬆症のある方は、カルシウムとビタミンDのとり方について医師・薬剤師に確認してください',
    ],
  },
  {
    condition: '甲状腺疾患',
    workoutWarnings: [
      '甲状腺機能低下症の方は、運動の量と休み方について医師・薬剤師に確認してください',
      '甲状腺機能亢進症で治療中の方は、高強度の運動を始める時期について医師・薬剤師に確認してください',
    ],
    nutritionWarnings: [
      '甲状腺疾患のある方は、ヨードの多い食品（昆布など）について医師・薬剤師に確認してください',
    ],
  },
  {
    condition: '高脂血症',
    workoutWarnings: [
      'スタチン系の薬を服用中に筋肉痛・脱力感が強くなったら、医師に相談してください',
    ],
    nutritionWarnings: [
      '高脂血症のある方は、脂質の種類と量（バター・ラード・肉の脂身など）について医師・薬剤師に確認してください',
      '高脂血症のある方は、コレステロールの多い食品について医師・薬剤師に確認してください',
    ],
  },
  {
    condition: '痛風',
    workoutWarnings: [
      '痛風の発作が出たら、運動を中断して安静にし、再開の時期を医師に相談してください',
      '痛風のある方は、運動中の水分のとり方について医師・薬剤師に確認してください',
    ],
    nutritionWarnings: [
      '痛風のある方は、プリン体の多い食品（レバー・イワシ・アジ・エビ・ビールなど）について医師・薬剤師に確認してください',
      '痛風のある方は、水分の量について医師・薬剤師に確認してください',
      '痛風のある方は、果糖の多い飲み物（清涼飲料水・果汁100%ジュースなど）について医師・薬剤師に確認してください',
    ],
  },
  {
    condition: '貧血',
    workoutWarnings: [
      'めまい・動悸・息切れが出たら、運動を中断し、医師に相談してください',
      '貧血のある方は、運動の強さを上げる時期について医師・薬剤師に確認してください',
    ],
    nutritionWarnings: [
      '貧血のある方は、鉄の多い食品（赤身肉・レバー・あさりなど）について医師・薬剤師に確認してください',
      '貧血のある方は、鉄と一緒にとる食品について医師・薬剤師に確認してください',
      '貧血のある方は、緑茶・コーヒー・牛乳を飲む時間について医師・薬剤師に確認してください',
    ],
  },
];

// ── Medication-specific rules ───────────────────────────────────────────────

export interface MedicationRule {
  keywords: string[];   // match by includes (case-insensitive)
  displayName: string;
  timingNote?: string;  // e.g. "食前30分、空腹時"
  /** AI prompt only (buildHealthContextPrompt) — never shown; the prompt goldens pin it. */
  foodInteractions: string[];
  /** Shown to the user: asks to confirm with a doctor/pharmacist, asserts nothing (lib/medical-notice.ts). */
  foodNotes: string[];
  /** Shown to the user, same wording rule. */
  exerciseNotes: string[];
}

export const MEDICATION_RULES: MedicationRule[] = [
  {
    keywords: ['ワーファリン', 'ワルファリン', 'warfarin'],
    displayName: 'ワーファリン（抗凝固薬）',
    foodInteractions: [
      '⚠️ 納豆・クロレラ・青汁は禁忌（大量のビタミンKが薬効を大幅に低下させます）',
      '⚠️ ブロッコリー・ほうれん草・小松菜などビタミンK含有食品は毎日一定量を維持してください（増減が危険）',
      'グレープフルーツは影響が少ないですが、大量摂取は避けてください',
    ],
    foodNotes: [
      'ワーファリンを服用中の方は、納豆・クロレラ・青汁について医師・薬剤師に確認してください',
      'ワーファリンを服用中の方は、ビタミンKを含む野菜（ブロッコリー・ほうれん草・小松菜など）の量について医師・薬剤師に確認してください',
      'ワーファリンを服用中の方は、グレープフルーツについて医師・薬剤師に確認してください',
    ],
    exerciseNotes: [
      'ワーファリンを服用中の方は、接触や転倒のおそれがある運動について医師・薬剤師に確認してください',
    ],
  },
  {
    keywords: ['スタチン', 'atorvastatin', 'rosuvastatin', 'クレストール', 'リピトール', 'リバロ', 'メバロチン'],
    displayName: 'スタチン系（脂質異常症）',
    foodInteractions: [
      '⚠️ グレープフルーツ・グレープフルーツジュースは禁忌（薬物代謝を阻害し筋炎リスクが上昇）',
    ],
    foodNotes: [
      'スタチン系の薬を服用中の方は、グレープフルーツ（ジュースを含む）について医師・薬剤師に確認してください',
    ],
    exerciseNotes: [
      'スタチン系の薬を服用中に筋肉痛・脱力・暗褐色の尿が出たら、すぐに医師に相談してください',
    ],
  },
  {
    keywords: ['メトホルミン', 'グルコファージ', 'メトグルコ'],
    displayName: 'メトホルミン（糖尿病）',
    timingNote: '食直後に服用（胃腸症状を軽減）',
    foodInteractions: [
      'アルコールは乳酸アシドーシスリスクを高めます。飲酒は控えめに',
    ],
    foodNotes: [
      'メトホルミンを服用中の方は、アルコールについて医師・薬剤師に確認してください',
    ],
    exerciseNotes: [
      'メトホルミンを服用中の方は、高強度の運動について医師・薬剤師に確認してください',
    ],
  },
  {
    keywords: ['インスリン', 'insulin', 'ノボラピッド', 'ランタス', 'ヒューマログ', 'レベミル'],
    displayName: 'インスリン',
    foodInteractions: [
      '炭水化物の量とタイミングを毎回一定にすると血糖管理がしやすくなります',
    ],
    foodNotes: [
      'インスリンを使用中の方は、炭水化物の量とタイミングについて医師・薬剤師に確認してください',
    ],
    exerciseNotes: [
      'インスリンを使用中の方は、運動前後の血糖測定と、運動後の低血糖への備えについて医師・薬剤師に確認してください',
      'インスリンを使用中の方は、運動する日の注射部位について医師・薬剤師に確認してください',
    ],
  },
  {
    keywords: ['レボチロキシン', 'チラーヂン', 'チロナミン'],
    displayName: 'レボチロキシン（甲状腺ホルモン）',
    timingNote: '起床直後・空腹時に服用。服用後1時間は食事・コーヒー・サプリを避ける',
    foodInteractions: [
      '⚠️ 服用後1時間以内にコーヒー・プロテイン・牛乳・大豆食品・カルシウムサプリを摂ると吸収が大幅に低下します',
      '食物繊維の多い食事は吸収を妨げる可能性があります（同時摂取を避けてください）',
    ],
    foodNotes: [
      'レボチロキシンを服用中の方は、コーヒー・プロテイン・牛乳・大豆食品・カルシウムサプリをとる時間について医師・薬剤師に確認してください',
      'レボチロキシンを服用中の方は、食物繊維の多い食事について医師・薬剤師に確認してください',
    ],
    exerciseNotes: [],
  },
  {
    keywords: ['ACE阻害薬', 'ARB', 'カルシウム拮抗薬', 'アムロジピン', 'オルメサルタン', 'テルミサルタン', 'エナラプリル', 'リシノプリル'],
    displayName: '降圧薬（ACE阻害薬/ARB/Ca拮抗薬）',
    foodInteractions: [
      'ACE阻害薬・ARB服用中はカリウムサプリや塩化カリウム系代替塩の使いすぎに注意（高カリウム血症）',
      'グレープフルーツはCa拮抗薬（アムロジピン等）の血中濃度を上げます。避けてください',
    ],
    foodNotes: [
      'ACE阻害薬・ARBを服用中の方は、カリウムサプリや塩化カリウム系の代替塩について医師・薬剤師に確認してください',
      'Ca拮抗薬（アムロジピンなど）を服用中の方は、グレープフルーツについて医師・薬剤師に確認してください',
    ],
    exerciseNotes: [
      '降圧薬を服用中に立ち上がってふらつくときは、運動を中断し、医師に相談してください',
    ],
  },
  {
    keywords: ['利尿薬', 'フロセミド', 'スピロノラクトン', 'ヒドロクロロチアジド'],
    displayName: '利尿薬',
    foodInteractions: [
      'チアジド系・ループ利尿薬はカリウムを排泄します。バナナ・アボカド・ほうれん草でK補充を',
      'スピロノラクトンはカリウムを保持します。カリウム過多に注意',
    ],
    foodNotes: [
      '利尿薬を服用中の方は、カリウムの多い食品（バナナ・アボカド・ほうれん草など）について医師・薬剤師に確認してください',
      'スピロノラクトンを服用中の方は、カリウムの多い食品について医師・薬剤師に確認してください',
    ],
    exerciseNotes: [
      '利尿薬を服用中の方は、運動前後の水分・電解質のとり方について医師・薬剤師に確認してください',
    ],
  },
  {
    keywords: ['ビスホスホネート', 'アレンドロン', 'リセドロン', 'ボナロン', 'フォサマック', 'アクトネル'],
    displayName: 'ビスホスホネート（骨粗鬆症）',
    timingNote: '起床直後・空腹時に服用。服用後30分は食事・飲料（水以外）・横臥を避ける',
    foodInteractions: [
      '⚠️ カルシウム・牛乳・ジュースと一緒に飲むと吸収がほぼゼロになります',
    ],
    foodNotes: [
      'ビスホスホネートを服用中の方は、薬を飲む前後の飲食（牛乳・ジュース・カルシウムなど）について医師・薬剤師に確認してください',
    ],
    exerciseNotes: [],
  },
  {
    keywords: ['NSAIDs', 'ロキソニン', 'ボルタレン', 'セレコキシブ', 'イブプロフェン', 'アスピリン', 'ナプロキセン'],
    displayName: 'NSAIDs（消炎鎮痛薬）',
    timingNote: '食後に服用（胃腸障害を軽減）',
    foodInteractions: [
      'アルコールは胃腸障害・出血リスクを高めます',
    ],
    foodNotes: [
      '消炎鎮痛薬（NSAIDs）を服用中の方は、アルコールについて医師・薬剤師に確認してください',
    ],
    exerciseNotes: [
      '消炎鎮痛薬（NSAIDs）を服用中の方は、筋トレ後の使い方について医師・薬剤師に確認してください',
    ],
  },
  {
    keywords: ['テトラサイクリン', 'ドキシサイクリン', 'ミノサイクリン'],
    displayName: 'テトラサイクリン系（抗生物質）',
    timingNote: '食間または食後（乳製品・カルシウムを含む食品の前後2時間は避ける）',
    foodInteractions: [
      '⚠️ 牛乳・ヨーグルト・カルシウムサプリ・鉄・マグネシウムと同時に飲むと吸収が激減します',
    ],
    foodNotes: [
      'テトラサイクリン系の薬を服用中の方は、牛乳・ヨーグルトや、カルシウム・鉄・マグネシウムのサプリをとる時間について医師・薬剤師に確認してください',
    ],
    exerciseNotes: [],
  },
];

// ── Helper functions ────────────────────────────────────────────────────────

/** Returns condition rules matching the user's health conditions. */
export function getConditionRules(healthConditions: string[]): ConditionRule[] {
  return CONDITION_RULES.filter(r => healthConditions.includes(r.condition));
}

/**
 * Shortest entry accepted as a partial name (entry inside a keyword, e.g.
 * 'ワーファ' → ワーファリン). Shorter entries over-matched: 'in' is inside
 * insulin, warfarin and atorvastatin. Exact and longer names still match.
 */
export const MIN_PARTIAL_MED_CHARS = 3;

/** Returns medication rules matching any of the user's medications. */
export function getMedicationRules(medications: string[]): MedicationRule[] {
  if (!medications.length) return [];
  // Normalised (NFKC, kana-folded, separator-free) so 'わーふぁりん' or
  // half-width 'ﾜｰﾌｧﾘﾝ' still triggers the warfarin rule. Blank entries are
  // ignored, and 1–2 character entries never count as a partial name
  // (ADR-008 P0-7): 'ン' would otherwise sit inside warfarin, insulin, ….
  return MEDICATION_RULES.filter(rule =>
    medicationMatches(rule.keywords, medications, MIN_PARTIAL_MED_CHARS),
  );
}

/** All workout warnings for the user. */
export function getWorkoutWarnings(healthConditions: string[], medications: string[]): string[] {
  const condWarnings = getConditionRules(healthConditions).flatMap(r => r.workoutWarnings);
  const medWarnings  = getMedicationRules(medications).flatMap(r => r.exerciseNotes);
  return [...new Set([...condWarnings, ...medWarnings])];
}

/** All nutrition/food warnings for the user. */
export function getNutritionWarnings(healthConditions: string[], medications: string[]): string[] {
  const condWarnings = getConditionRules(healthConditions).flatMap(r => r.nutritionWarnings);
  const medWarnings  = getMedicationRules(medications).flatMap(r => r.foodNotes);
  return [...new Set([...condWarnings, ...medWarnings])];
}

/** Format conditions + medications for AI prompt injection. */
export function buildHealthContextPrompt(
  healthConditions: string[],
  medications: string[],
  weightKg: number | null = null,
): string {
  if (!healthConditions.length && !medications.length) return '';
  const parts: string[] = [];
  if (healthConditions.length) {
    parts.push(`■ 持病: ${healthConditions.join('、')}`);
  }
  if (medications.length) {
    parts.push(`■ 服薬中: ${medications.join('、')}`);
    const rules = getMedicationRules(medications);
    rules.forEach(r => {
      if (r.foodInteractions.length) {
        parts.push(`  [${r.displayName}] 食事注意: ${r.foodInteractions.map(f => f.replace(/^⚠️ /, '')).join(' / ')}`);
      }
    });
  }
  // Every AI route (coach, weekly-report, suggest-workout, recommend) gets the
  // fluid instruction from here; listing the condition by name alone let the
  // model invent "drink more for kidney protection" (route smoke, 2026-11-17).
  if (isFluidNeutral(healthConditions)) parts.push(CKD_FLUID_PROMPT);
  // Same for protein: with only the condition name, coach and weekly-report
  // pushed CKD users toward their uncapped goal (99g→105g at a 58g cap).
  if (isProteinCapped(healthConditions)) parts.push(ckdProteinPrompt(weightKg));
  return parts.join('\n');
}
