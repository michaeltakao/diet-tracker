import { NextResponse } from 'next/server';
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { GEMINI_MODEL, aiQuotaResponse, generateWithRetry, jsonConfig, parseGeminiJson } from '@/lib/gemini';
import { guardAiRoute, recordAiUsage } from '@/lib/api-guard';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import {
  buildHealthContextPrompt,
  ckdProteinCapG,
  isFluidNeutral,
  isProteinCapped,
  parseWeightKg,
} from '@/lib/medication-rules';

const apiKey = process.env.GEMINI_API_KEY;

interface CoachRequest {
  today: string; // YYYY-MM-DD
  todayCalories: number;
  todayProtein: number;
  todayFat: number;
  todayCarbs: number;
  calorieGoal: number;
  proteinGoal: number;
  fatGoal: number;
  carbsGoal: number;
  waterConsumed: number;  // ml
  waterGoal: number;      // ml
  todayWorkouts: Array<{ name: string; weight: number; reps: number; sets: number }>;
  recentFoodLog: Array<{ date: string; time: string; name: string; calories: number; mealType: string }>;
  recentWorkoutLog: Array<{ date: string; name: string; weight: number }>;
  streak: number;
  healthConditions?: string[];
  medications?: string[];
  /** Latest logged body weight (kg); drives the CKD protein cap. */
  weightKg?: number | null;
}

const SYSTEM_PROMPT = `You are a friendly, encouraging Japanese personal health coach inside a diet tracking app.
The user will provide today's nutrition data, workout records, and recent history.
If the user has chronic conditions or takes medications, tailor your advice accordingly — reference specific constraints or interactions relevant to their situation.

Respond in Japanese. Be specific and personalized. Reference actual numbers from the data. Keep it warm, encouraging, and practical.`;

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    todayAdvice:       { type: Type.STRING, description: "2-3 sentences about today's nutrition & workouts, specific praise or correction" },
    habitInsight:      { type: Type.STRING, description: '1-2 sentences analyzing eating/workout time patterns — e.g. late-night snacking, skipping breakfast, workout timing vs meals' },
    tomorrowTip:       { type: Type.STRING, description: '1 actionable tip for tomorrow, condition-aware if applicable' },
    motivationMessage: { type: Type.STRING, description: 'short energetic motivational line' },
  },
  required: ['todayAdvice', 'habitInsight', 'tomorrowTip', 'motivationMessage'],
};

export async function POST(request: Request): Promise<NextResponse> {
  const guard = await guardAiRoute(request, 'coach');
  if ('blocked' in guard) return guard.blocked;

  const rl = checkRateLimit(guard.clientId, 'coach', RATE_LIMITS['coach']);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait before retrying.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil(rl.resetAfterMs / 1000)) },
      }
    );
  }

  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured.' },
      { status: 500 }
    );
  }

  try {
    const body = await request.json() as CoachRequest;

    const conditions = body.healthConditions ?? [];
    const weightKg = parseWeightKg(body.weightKg);
    const healthCtx = buildHealthContextPrompt(conditions, body.medications ?? [], weightKg);

    // CKD: never show the (uncapped) protein goal next to intake — it invited
    // "eat more protein" advice above the renal cap (route smoke, 2026-11-17).
    const proteinCap = ckdProteinCapG(weightKg);
    const proteinTarget = !isProteinCapped(conditions)
      ? ` / ${body.proteinGoal}g`
      : proteinCap != null ? `（腎臓病の上限目安: ${proteinCap}g）` : '';

    const userMessage = `
${healthCtx ? `【ユーザーの健康状態】\n${healthCtx}\n\n` : ''}【今日の栄養データ (${body.today})】
- カロリー: ${body.todayCalories} / ${body.calorieGoal} kcal (${Math.round((body.todayCalories / body.calorieGoal) * 100)}%)
- タンパク質: ${body.todayProtein}g${proteinTarget}
- 脂質: ${body.todayFat}g / ${body.fatGoal}g
- 炭水化物: ${body.todayCarbs}g / ${body.carbsGoal}g${isFluidNeutral(conditions) ? '' : `
- 水分: ${body.waterConsumed}ml / ${body.waterGoal}ml`}

【今日のトレーニング】
${body.todayWorkouts.length === 0
  ? 'なし'
  : body.todayWorkouts.map((w) => `- ${w.name}: ${w.weight}kg × ${w.reps}回 × ${w.sets}set`).join('\n')}

【最近の食事ログ (直近10件)】
${body.recentFoodLog.map((f) => `- ${f.date} ${f.time} [${f.mealType}] ${f.name} (${f.calories}kcal)`).join('\n')}

【最近のトレーニング履歴】
${body.recentWorkoutLog.length === 0
  ? 'なし'
  : body.recentWorkoutLog.map((w) => `- ${w.date} ${w.name} ${w.weight}kg`).join('\n')}

【継続記録】${body.streak}日連続
    `.trim();

    const ai = new GoogleGenAI({ apiKey });
    const response = await generateWithRetry(ai, {
      model: GEMINI_MODEL,
      config: jsonConfig(RESPONSE_SCHEMA),
      contents: [
        { role: 'user', parts: [{ text: SYSTEM_PROMPT + '\n\n' + userMessage }] },
      ],
    });

    await recordAiUsage(guard.userId, 'coach', response.usageMetadata?.totalTokenCount);

    const parsed = parseGeminiJson<{
      todayAdvice: string;
      habitInsight: string;
      tomorrowTip: string;
      motivationMessage: string;
    }>(response.text);

    return NextResponse.json(parsed);
  } catch (error) {
    // Generic message only — never echo raw model output or error internals.
    console.error('Coach API error:', error);
    const quota = aiQuotaResponse(error);
    if (quota) return quota;
    return NextResponse.json({ error: 'Coach request failed. Please try again.' }, { status: 500 });
  }
}
