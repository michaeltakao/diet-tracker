'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Save, Check, Upload, Trash2, Database, FileJson, FileSpreadsheet, User, Pill, Plus, X, Sparkles } from 'lucide-react';
import { getAppData, updateGoals, recordGoalSnapshot, isPurposeChosen, markPurposeChosen, getHealthProfile, updateHealthProfile, getLatestWeightEntry, getStreakState } from '@/lib/data';
import { getEarnedTitleKeys } from '@/lib/data/titles';
import { evaluateTitles, awardTitle, type TitleKey } from '@/lib/titles';
import TitleDisplay from '@/components/TitleDisplay';
import { DailyGoals, UserHealthProfile, FitnessGoal, ActivityLevel } from '@/lib/types';
import { recommendedGoals, ageBand } from '@/lib/nutrition-standards';
import { isProteinCapped, ckdProteinCapG, CKD_PROTEIN_G_PER_KG } from '@/lib/medication-rules';
import { getTextScale, setTextScale, type TextScale } from '@/components/TextScaleInit';
import { getStoredEasyMode, setEasyMode } from '@/lib/easy-mode';
import {
  getStorageStats, exportDataAsJSON, exportDataAsCSV,
  importFromFile, clearAllData, StorageStats,
} from '@/lib/export';
import BottomNav from '@/components/BottomNav';
import AccountSection from '@/components/AccountSection';
import PushSettingsRow from '@/components/PushSettingsRow';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Translations } from '@/lib/i18n';
import { useWeightUnit } from '@/lib/units';

interface GoalForm {
  calories:   string;
  protein:    string;
  fat:        string;
  carbs:      string;
  water:      string;
  goalWeight: string;
}

const HEALTH_CONDITIONS = [
  '糖尿病', '高血圧', '高脂血症', '腎臓病', '心臓病',
  '骨粗鬆症', '貧血', 'セリアック病', '痛風', '甲状腺疾患',
] as const;

const DIETARY_RESTRICTIONS = [
  'ベジタリアン', 'ヴィーガン', 'グルテンフリー',
  '乳製品除去', 'ナッツアレルギー', '低FODMAP', 'ハラール',
] as const;

function getFitnessGoals(t: Translations): Array<{ value: FitnessGoal; label: string; icon: string }> {
  return [
    { value: 'weight_loss',  label: t.fitnessGoalWeightLoss,  icon: '📉' },
    { value: 'muscle_gain',  label: t.fitnessGoalMuscleGain,  icon: '💪' },
    { value: 'maintenance',  label: t.fitnessGoalMaintenance, icon: '⚖️' },
    { value: 'endurance',    label: t.fitnessGoalEndurance,   icon: '🏃' },
    { value: 'flexibility',  label: t.fitnessGoalFlexibility, icon: '🧘' },
  ];
}

function getActivityLevels(t: Translations): Array<{ value: ActivityLevel; label: string }> {
  return [
    { value: 'sedentary',          label: t.activityLevelSedentary },
    { value: 'lightly_active',     label: t.activityLevelLightlyActive },
    { value: 'moderately_active',  label: t.activityLevelModeratelyActive },
    { value: 'very_active',        label: t.activityLevelVeryActive },
    { value: 'extra_active',       label: t.activityLevelExtraActive },
  ];
}

const inputCls = `
  w-full px-3.5 py-3 rounded-2xl text-sm font-semibold
  border border-line-strong
  bg-surface-2
  text-fg
  placeholder:text-faint
  focus:outline-none focus:ring-2 focus:ring-[var(--ring)] focus:border-transparent
  transition-all duration-200
  tabular-nums
`;

export default function SettingsPage() {
  const router = useRouter();
  const { t, lang, setLang } = useLanguage();
  const { unit, setUnit } = useWeightUnit();
  const [form, setForm] = useState<GoalForm>({
    calories:   '2000',
    protein:    '150',
    fat:        '60',
    carbs:      '200',
    water:      '2000',
    goalWeight: '',
  });
  const [saved,        setSaved]        = useState(false);
  const [stats,        setStats]        = useState<StorageStats | null>(null);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [importMsg,    setImportMsg]    = useState<{ ok: boolean; text: string } | null>(null);
  const [healthProfile, setHealthProfile] = useState<UserHealthProfile>({
    age: null, sex: null, heightCm: null, healthConditions: [], dietaryRestrictions: [],
    medications: [], fitnessGoal: 'maintenance', activityLevel: 'moderately_active',
  });
  const [medInput, setMedInput] = useState('');
  const [textScale, setTextScaleState] = useState<TextScale>('standard');
  const [purposeTouched, setPurposeTouched] = useState(false);
  const [easyMode, setEasyModeState] = useState(false);
  const [earnedTitles, setEarnedTitles] = useState<Set<TitleKey>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Latest body weight, for the CKD protein-cap note beside the protein goal.
  const [latestWeightKg, setLatestWeightKg] = useState<number | null>(null);

  useEffect(() => {
    const data = getAppData();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe client-only data load on mount
    setForm({
      calories:   String(data.goals.calories),
      protein:    String(data.goals.protein),
      fat:        String(data.goals.fat),
      carbs:      String(data.goals.carbs),
      water:      String(data.goals.water ?? 2000),
      goalWeight: data.goals.goalWeight ? String(data.goals.goalWeight) : '',
    });
    setStats(getStorageStats());
    setHealthProfile(getHealthProfile());
    setLatestWeightKg(getLatestWeightEntry()?.weight ?? null);
    setTextScaleState(getTextScale());
    setEasyModeState(getStoredEasyMode());

    // Solo Leveling titles (Phase 4) — evaluate + award any newly-earned
    // titles, then reflect the (possibly updated) earned set in state.
    void (async () => {
      const alreadyEarned = getEarnedTitleKeys();
      const streakState = getStreakState();
      const waterLogDayCount = Object.values(data.waterByDate).filter((ml) => ml > 0).length;
      const ctx = {
        streak: streakState.current,
        longestStreak: streakState.longest,
        mealCount: data.foodEntries.length,
        workoutCount: data.workoutEntries.length,
        waterLogDayCount,
        highestRank: data.highestRank,
      };
      const newlyEarned = evaluateTitles(ctx, alreadyEarned);
      for (const def of newlyEarned) {
        await awardTitle(null, def.key);
      }
      setEarnedTitles(getEarnedTitleKeys());
    })();
  }, []);

  const refreshStats = () => setStats(getStorageStats());

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const result = await importFromFile(file);
    if (result.success) {
      refreshStats();
      setImportMsg({ ok: true, text: `インポート完了 — ${result.stats.foodCount} 食事 / ${result.stats.workoutCount} ワークアウト / ${result.stats.weightCount} 体重` });
    } else {
      setImportMsg({ ok: false, text: `エラー: ${result.error}` });
    }
    setTimeout(() => setImportMsg(null), 4000);
    e.target.value = '';
  };

  const handleClear = () => {
    if (!clearConfirm) { setClearConfirm(true); return; }
    clearAllData();
    refreshStats();
    setClearConfirm(false);
    setImportMsg({ ok: true, text: 'データをすべて削除しました' });
    setTimeout(() => setImportMsg(null), 3000);
  };

  const handleSave = () => {
    const goals: DailyGoals = {
      calories:   Number(form.calories)   || 2000,
      protein:    Number(form.protein)    || 150,
      fat:        Number(form.fat)        || 60,
      carbs:      Number(form.carbs)      || 200,
      water:      Number(form.water)      || 2000,
      goalWeight: form.goalWeight ? Number(form.goalWeight) : undefined,
    };
    updateGoals(goals);
    updateHealthProfile(healthProfile);
    // goal_history: the purpose counts only if the user actively chose it —
    // the stored default ('maintenance') is not a choice.
    if (purposeTouched) markPurposeChosen();
    void recordGoalSnapshot(isPurposeChosen() ? healthProfile.fitnessGoal : null, goals);
    setSaved(true);
    setTimeout(() => setSaved(false), 2400);
  };

  const toggleCondition = (item: string) => {
    setHealthProfile(prev => ({
      ...prev,
      healthConditions: prev.healthConditions.includes(item)
        ? prev.healthConditions.filter(c => c !== item)
        : [...prev.healthConditions, item],
    }));
    setSaved(false);
  };

  const toggleRestriction = (item: string) => {
    setHealthProfile(prev => ({
      ...prev,
      dietaryRestrictions: prev.dietaryRestrictions.includes(item)
        ? prev.dietaryRestrictions.filter(r => r !== item)
        : [...prev.dietaryRestrictions, item],
    }));
    setSaved(false);
  };

  const updateField = (field: keyof GoalForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaved(false);
  };

  // 食事摂取基準ベースの推奨値 — 年齢12歳以上が設定されている場合のみ有効
  const recommendReady = ageBand(healthProfile.age) !== null;
  // Display-only: getRealGoals() applies this cap at read time; the stored
  // goal stays the user's value (no blocking, no auto-rewrite).
  const proteinCapped = isProteinCapped(healthProfile.healthConditions ?? []);
  const proteinCapG = proteinCapped ? ckdProteinCapG(latestWeightKg) : null;

  const applyRecommendedGoals = () => {
    const rec = recommendedGoals(healthProfile, getLatestWeightEntry()?.weight ?? null);
    if (!rec) return;
    // kcal/P/F/C のみ上書き — water と goalWeight はユーザー設定を維持
    setForm(prev => ({
      ...prev,
      calories: String(rec.calories),
      protein:  String(rec.protein),
      fat:      String(rec.fat),
      carbs:    String(rec.carbs),
    }));
    setSaved(false);
  };

  const changeTextScale = (scale: TextScale) => {
    setTextScale(scale);
    setTextScaleState(scale);
  };

  const changeEasyMode = (on: boolean) => {
    setEasyMode(on);
    setEasyModeState(on);
  };

  const cardCls = 'bg-card rounded-2xl shadow-card border border-line p-4';

  return (
    <div className="max-w-md lg:max-w-2xl mx-auto pb-28 lg:pb-8 px-4 lg:px-6 bg-[var(--background)] min-h-screen">
      {/* ── Header ────────────────────────────── */}
      <div className="flex items-center gap-3 pt-6 pb-5">
        <button
          onClick={() => router.back()}
          aria-label="戻る"
          className="
            w-11 h-11 rounded-2xl
            bg-card shadow-card border border-line
            flex items-center justify-center
            text-faint
            hover:text-fg
            hover:scale-[1.04] active:scale-95
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
            transition-all duration-200
          "
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <h1 className="text-2xl font-black text-fg tracking-tight">
          {t.settings} ⚙️
        </h1>
      </div>

      {/* ── Account ───────────────────────────── */}
      <AccountSection cardCls={cardCls} />

      {/* ── Solo Leveling titles (Phase 4) ───────────────── */}
      <div className="mb-3">
        <TitleDisplay earned={earnedTitles} />
      </div>

      {/* ── Web Push (authed users only; hidden for guests) ── */}
      <PushSettingsRow cardCls={cardCls} />

      {/* ── Language ──────────────────────────── */}
      <div className={`${cardCls} mb-3`}>
        <label className="block text-xs font-black text-faint uppercase tracking-widest mb-3">
          {t.language}
        </label>
        <div className="flex gap-2">
          {([
            { code: 'ja' as const, flag: '🇯🇵', label: '日本語' },
            { code: 'en' as const, flag: '🇺🇸', label: 'English' },
          ] as const).map(({ code, flag, label }) => (
            <button
              key={code}
              onClick={() => setLang(code)}
              className={`
                flex-1 py-3 rounded-2xl text-sm font-bold
                flex items-center justify-center gap-2
                transition-all duration-200
                hover:scale-[1.02] active:scale-95
                ${lang === code
                  ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-[0_4px_12px_rgba(88,204,2,0.35)]'
                  : 'bg-surface-2 text-muted hover:bg-line'}
              `}
            >
              <span>{flag}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Weight unit ───────────────────────── */}
      <div className={`${cardCls} mb-3`}>
        <label className="block text-xs font-black text-faint uppercase tracking-widest mb-3">
          {lang === 'en' ? 'Weight unit' : '重量の単位'}
        </label>
        <div className="flex gap-2">
          {([
            { code: 'kg' as const,  label: 'kg'  },
            { code: 'lbs' as const, label: 'lbs' },
          ]).map(({ code, label }) => (
            <button
              key={code}
              onClick={() => setUnit(code)}
              aria-pressed={unit === code}
              className={`
                flex-1 py-3 rounded-2xl text-sm font-bold
                transition-all duration-200 hover:scale-[1.02] active:scale-95
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
                ${unit === code
                  ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-[0_4px_12px_rgba(88,204,2,0.35)]'
                  : 'bg-surface-2 text-muted hover:bg-line'}
              `}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-faint mt-2">
          {lang === 'en'
            ? 'Display only — data is always stored in kg.'
            : '表示のみ切り替えます（データは常にkgで保存）。'}
        </p>
      </div>

      {/* ── Text scale ────────────────────────── */}
      <div className={`${cardCls} mb-3`}>
        <label className="block text-xs font-black text-faint uppercase tracking-widest mb-3">
          {lang === 'en' ? 'Text size' : '文字サイズ'}
        </label>
        <div className="flex gap-2">
          {([
            { code: 'standard' as const, label: lang === 'en' ? 'Standard'    : '標準' },
            { code: 'large'    as const, label: lang === 'en' ? 'Large'       : '大'   },
            { code: 'xlarge'   as const, label: lang === 'en' ? 'Extra large' : '特大' },
          ]).map(({ code, label }) => (
            <button
              key={code}
              onClick={() => changeTextScale(code)}
              aria-pressed={textScale === code}
              className={`
                flex-1 py-3 rounded-2xl text-sm font-bold
                transition-all duration-200 hover:scale-[1.02] active:scale-95
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
                ${textScale === code
                  ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-[0_4px_12px_rgba(88,204,2,0.35)]'
                  : 'bg-surface-2 text-muted hover:bg-line'}
              `}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-faint mt-2">
          {lang === 'en'
            ? 'Larger text across the whole app.'
            : 'アプリ全体の文字を大きく表示します。'}
        </p>
      </div>

      {/* ── Easy Mode ─────────────────────────── */}
      <div className={`${cardCls} mb-3`}>
        <label className="block text-xs font-black text-faint uppercase tracking-widest mb-3">
          {t.easyModeLabel}
        </label>
        <div className="flex gap-2">
          {([
            { on: false, label: lang === 'en' ? 'Off' : 'オフ' },
            { on: true,  label: lang === 'en' ? 'On'  : 'オン' },
          ]).map(({ on, label }) => (
            <button
              key={String(on)}
              onClick={() => changeEasyMode(on)}
              aria-pressed={easyMode === on}
              className={`
                flex-1 py-3 rounded-2xl text-sm font-bold
                transition-all duration-200 hover:scale-[1.02] active:scale-95
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
                ${easyMode === on
                  ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-[0_4px_12px_rgba(88,204,2,0.35)]'
                  : 'bg-surface-2 text-muted hover:bg-line'}
              `}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-faint mt-2">
          {t.easyModeDesc}
        </p>
      </div>

      {/* ── Daily Goals ───────────────────────── */}
      <div className={`${cardCls} mb-3 space-y-4`}>
        <p className="text-xs font-black text-faint uppercase tracking-widest">
          {t.dailyGoals}
        </p>

        <div>
          <button
            onClick={applyRecommendedGoals}
            disabled={!recommendReady}
            className={`
              w-full flex items-center justify-center gap-2
              py-3 rounded-2xl text-xs font-bold
              transition-all duration-200
              ${recommendReady
                ? 'bg-violet-50 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400 border border-violet-100 dark:border-violet-800 hover:bg-violet-100 dark:hover:bg-violet-900/50 hover:scale-[1.02] active:scale-[0.97]'
                : 'bg-surface-2 text-faint border border-line cursor-not-allowed opacity-60'}
            `}
          >
            <Sparkles size={14} aria-hidden="true" />
            {t.applyRecommendedGoals}
          </button>
          <p className="text-[10px] text-faint mt-1.5">
            {recommendReady
              ? t.recommendedGoalsNote
              : t.recommendedGoalsLocked}
          </p>
        </div>

        {([
          {
            field:  'calories' as const,
            label:  t.calorieGoal,
            icon:   '🔥',
            accent: 'focus:ring-brand-400',
          },
          {
            field:  'protein'  as const,
            label:  t.proteinGoal,
            icon:   '💪',
            accent: 'focus:ring-brand-400',
          },
          {
            field:  'fat'      as const,
            label:  t.fatGoal,
            icon:   '🥑',
            accent: 'focus:ring-amber-400',
          },
          {
            field:  'carbs'    as const,
            label:  t.carbsGoal,
            icon:   '🌾',
            accent: 'focus:ring-blue-400',
          },
          {
            field:  'water'    as const,
            label:  t.waterGoal,
            icon:   '💧',
            accent: 'focus:ring-sky-400',
          },
        ] as const).map(({ field, label, icon, accent }) => (
          <div key={field}>
            <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
              <span>{icon}</span>
              <span>{label}</span>
            </label>
            <input
              type="number"
              value={form[field]}
              onChange={(e) => updateField(field, e.target.value)}
              min="0"
              className={`${inputCls} ${accent}`}
            />
            {field === 'protein' && proteinCapped && (
              proteinCapG == null ? (
                <p className="text-xs text-muted mt-1.5">
                  腎臓病のため、体重を記録すると表示・AIでタンパク質の上限（{CKD_PROTEIN_G_PER_KG} g/kg）を適用します
                </p>
              ) : Number(form.protein) > proteinCapG ? (
                <p className="text-xs text-muted mt-1.5">
                  腎臓病のため、表示・AIでは上限 {proteinCapG}g（{CKD_PROTEIN_G_PER_KG} g/kg）を適用します
                </p>
              ) : null
            )}
          </div>
        ))}
      </div>

      {/* ── Weight Goal ───────────────────────── */}
      <div className={`${cardCls} mb-5`}>
        <p className="text-xs font-black text-faint uppercase tracking-widest mb-4">
          ⚖️ {t.weightGoal}
        </p>
        <input
          type="number"
          value={form.goalWeight}
          onChange={(e) => updateField('goalWeight', e.target.value)}
          placeholder="例: 65.0"
          min="20"
          max="300"
          step="0.1"
          className={`${inputCls} focus:ring-indigo-400`}
        />
        {form.goalWeight && (
          <p className="text-xs text-indigo-500 dark:text-indigo-400 font-medium mt-2 text-right animate-slide-in-up">
            目標: {form.goalWeight} kg
          </p>
        )}
      </div>

      {/* ── Health Profile ───────────────────── */}
      <div className={`${cardCls} mt-3 mb-3 space-y-5`}>
        <p className="text-xs font-black text-faint uppercase tracking-widest flex items-center gap-1.5">
          <User size={13} />
          健康プロフィール（パーソナライズ推薦に使用）
        </p>

        {/* Age */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
            <span>🎂</span>
            <span>年齢</span>
          </label>
          <input
            type="number"
            value={healthProfile.age ?? ''}
            onChange={e => {
              const v = e.target.value;
              setHealthProfile(prev => ({ ...prev, age: v ? Number(v) : null }));
              setSaved(false);
            }}
            placeholder="例: 25"
            min="1"
            max="120"
            className={`${inputCls} focus:ring-rose-400`}
          />
        </div>

        {/* Sex */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
            <span>🚻</span>
            <span>性別（任意）</span>
          </label>
          <div className="flex gap-2">
            {([
              { value: 'male'   as const, label: '男性' },
              { value: 'female' as const, label: '女性' },
              { value: null,              label: '未設定' },
            ]).map(({ value, label }) => (
              <button
                key={label}
                onClick={() => { setHealthProfile(prev => ({ ...prev, sex: value })); setSaved(false); }}
                aria-pressed={(healthProfile.sex ?? null) === value}
                className={`
                  flex-1 py-2.5 rounded-2xl text-xs font-bold
                  transition-all duration-200 hover:scale-[1.02] active:scale-95
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
                  ${(healthProfile.sex ?? null) === value
                    ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-[0_4px_12px_rgba(139,92,246,0.3)]'
                    : 'bg-surface-2 text-muted hover:bg-line'}
                `}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-faint mt-1.5">
            未設定の場合は男女平均の推奨値を使用します
          </p>
        </div>

        {/* Height */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
            <span>📏</span>
            <span>身長（cm・任意）</span>
          </label>
          <input
            type="number"
            value={healthProfile.heightCm ?? ''}
            onChange={e => {
              const v = e.target.value;
              setHealthProfile(prev => ({ ...prev, heightCm: v ? Number(v) : null }));
              setSaved(false);
            }}
            placeholder="例: 165.0"
            min="80"
            max="250"
            step="0.1"
            className={`${inputCls} focus:ring-rose-400`}
          />
        </div>

        {/* Fitness goal */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
            <span>🎯</span>
            <span>{t.fitnessGoalHeading}</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {getFitnessGoals(t).map(({ value, label, icon }) => (
              <button
                key={value}
                onClick={() => { setHealthProfile(prev => ({ ...prev, fitnessGoal: value })); setPurposeTouched(true); setSaved(false); }}
                className={`
                  py-2.5 rounded-2xl text-xs font-bold
                  flex flex-col items-center gap-1
                  transition-all duration-200 hover:scale-[1.02] active:scale-95
                  ${healthProfile.fitnessGoal === value
                    ? 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[0_4px_12px_rgba(139,92,246,0.35)]'
                    : 'bg-surface-2 text-muted hover:bg-line'}
                `}
              >
                <span>{icon}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Activity level */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
            <span>⚡</span>
            <span>{t.activityLevelHeading}</span>
          </label>
          <div className="space-y-1.5">
            {getActivityLevels(t).map(({ value, label }) => (
              <button
                key={value}
                onClick={() => { setHealthProfile(prev => ({ ...prev, activityLevel: value })); setSaved(false); }}
                className={`
                  w-full py-2.5 px-3.5 rounded-2xl text-xs font-bold text-left
                  transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]
                  ${healthProfile.activityLevel === value
                    ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-[0_4px_12px_rgba(139,92,246,0.3)]'
                    : 'bg-surface-2 text-muted hover:bg-line'}
                `}
              >
                {value === healthProfile.activityLevel ? '● ' : '○ '}{label}
              </button>
            ))}
          </div>
        </div>

        {/* Health conditions */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
            <span>🏥</span>
            <span>健康状態・疾患（複数選択可）</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {HEALTH_CONDITIONS.map(item => {
              const active = healthProfile.healthConditions.includes(item);
              return (
                <button
                  key={item}
                  onClick={() => toggleCondition(item)}
                  className={`
                    px-3 py-1.5 rounded-full text-xs font-bold
                    transition-all duration-200 hover:scale-[1.04] active:scale-95
                    ${active
                      ? 'bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-700'
                      : 'bg-surface-2 text-faint border border-line hover:bg-line'}
                  `}
                >
                  {active ? '✓ ' : ''}{item}
                </button>
              );
            })}
          </div>
        </div>

        {/* Medications */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide">
              <Pill size={12} />
              <span>服薬中の薬（任意）</span>
            </label>
            <button
              onClick={() => router.push('/meds')}
              className="text-[10px] font-bold text-violet-500 dark:text-violet-400 hover:underline"
            >
              服薬管理を開く →
            </button>
          </div>
          {/* Tag list */}
          {(healthProfile.medications ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {(healthProfile.medications ?? []).map(med => (
                <span
                  key={med}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-700"
                >
                  {med}
                  <button
                    onClick={() => {
                      setHealthProfile(prev => ({
                        ...prev,
                        medications: (prev.medications ?? []).filter(m => m !== med),
                      }));
                      setSaved(false);
                    }}
                    aria-label={`${med}を削除`}
                    className="rounded hover:text-danger transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
                  >
                    <X size={10} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
          {/* Input */}
          <div className="flex gap-2">
            <input
              type="text"
              value={medInput}
              onChange={e => setMedInput(e.target.value)}
              onKeyDown={e => {
                if ((e.key === 'Enter' || e.key === ',') && medInput.trim()) {
                  e.preventDefault();
                  const name = medInput.trim().replace(/,$/, '');
                  if (name && !(healthProfile.medications ?? []).includes(name)) {
                    setHealthProfile(prev => ({
                      ...prev,
                      medications: [...(prev.medications ?? []), name],
                    }));
                    setSaved(false);
                  }
                  setMedInput('');
                }
              }}
              placeholder="薬名を入力してEnter（例: メトホルミン）"
              className={`${inputCls} flex-1 focus:ring-violet-400`}
            />
            <button
              onClick={() => {
                const name = medInput.trim();
                if (name && !(healthProfile.medications ?? []).includes(name)) {
                  setHealthProfile(prev => ({
                    ...prev,
                    medications: [...(prev.medications ?? []), name],
                  }));
                  setSaved(false);
                }
                setMedInput('');
              }}
              aria-label="薬を追加"
              className="px-3 py-2 rounded-2xl bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 hover:bg-violet-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          <p className="text-[10px] text-faint mt-1.5">
            AIコーチが服薬状況を考慮したアドバイスを行います
          </p>
        </div>

        {/* Dietary restrictions */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-faint uppercase tracking-wide mb-2">
            <span>🥗</span>
            <span>食事制限（複数選択可）</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {DIETARY_RESTRICTIONS.map(item => {
              const active = healthProfile.dietaryRestrictions.includes(item);
              return (
                <button
                  key={item}
                  onClick={() => toggleRestriction(item)}
                  className={`
                    px-3 py-1.5 rounded-full text-xs font-bold
                    transition-all duration-200 hover:scale-[1.04] active:scale-95
                    ${active
                      ? 'bg-brand-100 dark:bg-brand-900/40 text-brand-600 dark:text-brand-400 border border-brand-300 dark:border-brand-700'
                      : 'bg-surface-2 text-faint border border-line hover:bg-line'}
                  `}
                >
                  {active ? '✓ ' : ''}{item}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Save button ───────────────────────── */}
      <Button size="lg" className="w-full" onClick={handleSave}>
        {saved ? (
          <>
            <Check size={18} strokeWidth={3} />
            {t.saved}
          </>
        ) : (
          <>
            <Save size={17} />
            {t.saveSettings}
          </>
        )}
      </Button>

      {/* ── Data & Storage ────────────────────── */}
      <div className={`${cardCls} mt-5 mb-3`}>
        <p className="text-xs font-black text-faint uppercase tracking-widest mb-4 flex items-center gap-1.5">
          <Database size={13} />
          データ管理
        </p>

        {/* Storage stats */}
        {stats && (
          <div className="grid grid-cols-3 gap-2 mb-4">
            {[
              { label: '食事', value: stats.foodCount,    icon: '🍽️' },
              { label: 'ワークアウト', value: stats.workoutCount, icon: '💪' },
              { label: '体重', value: stats.weightCount,  icon: '⚖️' },
            ].map(({ label, value, icon }) => (
              <div
                key={label}
                className="bg-surface-2 rounded-2xl p-2.5 text-center"
              >
                <div className="text-base">{icon}</div>
                <div className="text-lg font-black text-fg tabular-nums leading-tight">
                  {value}
                </div>
                <div className="text-[10px] font-semibold text-faint mt-0.5">
                  {label}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Storage usage bar */}
        {stats && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-faint">
                使用容量
              </span>
              <span className="text-xs font-black text-muted tabular-nums">
                {stats.usedKB} KB
              </span>
            </div>
            <div className="w-full h-2 bg-surface-2 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-500 transition-all duration-500"
                style={{ width: `${Math.min((stats.usedBytes / (4 * 1024 * 1024)) * 100, 100)}%` }}
              />
            </div>
            <p className="text-[10px] text-faint mt-1 text-right">
              最大 4 MB
            </p>
          </div>
        )}

        {/* Export buttons */}
        <div className="flex gap-2 mb-2">
          <button
            onClick={() => exportDataAsJSON()}
            className="
              flex-1 flex items-center justify-center gap-2
              py-3 rounded-2xl text-xs font-bold
              bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400
              border border-blue-100 dark:border-blue-800
              hover:bg-blue-100 dark:hover:bg-blue-900/50
              hover:scale-[1.02] active:scale-[0.97]
              transition-all duration-200
            "
          >
            <FileJson size={14} />
            JSON バックアップ
          </button>
          <button
            onClick={() => exportDataAsCSV()}
            className="
              flex-1 flex items-center justify-center gap-2
              py-3 rounded-2xl text-xs font-bold
              bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400
              border border-brand-100 dark:border-brand-800
              hover:bg-brand-100 dark:hover:bg-brand-900/50
              hover:scale-[1.02] active:scale-[0.97]
              transition-all duration-200
            "
          >
            <FileSpreadsheet size={14} />
            CSV エクスポート
          </button>
        </div>

        {/* Import button */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleImport}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="
            w-full flex items-center justify-center gap-2
            py-3 rounded-2xl text-xs font-bold
            bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400
            border border-indigo-100 dark:border-indigo-800
            hover:bg-indigo-100 dark:hover:bg-indigo-900/50
            hover:scale-[1.02] active:scale-[0.97]
            transition-all duration-200
            mb-2
          "
        >
          <Upload size={14} />
          バックアップから復元（JSON）
        </button>

        {/* Import result toast */}
        {importMsg && (
          <div className={`
            text-xs font-semibold px-3 py-2.5 rounded-xl mb-2 animate-slide-in-up
            ${importMsg.ok
              ? 'bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400 border border-brand-200 dark:border-brand-800'
              : 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800'}
          `}>
            {importMsg.ok ? '✅ ' : '❌ '}{importMsg.text}
          </div>
        )}

        {/* Clear all data */}
        <button
          onClick={handleClear}
          onBlur={() => setClearConfirm(false)}
          className={`
            w-full flex items-center justify-center gap-2
            py-3 rounded-2xl text-xs font-bold
            transition-all duration-200
            hover:scale-[1.02] active:scale-[0.97]
            ${clearConfirm
              ? 'bg-red-500 text-white shadow-[0_4px_12px_rgba(239,68,68,0.4)]'
              : 'bg-red-50 dark:bg-red-900/30 text-red-500 dark:text-red-400 border border-red-100 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/50'}
          `}
        >
          <Trash2 size={14} />
          {clearConfirm ? '本当に削除する？（もう一度タップで確定）' : 'すべてのデータを削除'}
        </button>
      </div>

      <BottomNav />
    </div>
  );
}
