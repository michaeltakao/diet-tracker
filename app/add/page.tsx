'use client';

import { todayJst, nowJstTime, jstTimestamp } from '@/lib/format-date';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, PenLine, Clock, Zap, BookmarkPlus, Heart, ScanBarcode } from 'lucide-react';
import { addFoodEntry, removeFoodEntry, getRecentFoods, getHealthProfile, getFavoriteFoods, getAllFoodEntries, getInstructions } from '@/lib/data';
import { scaleFood, type ScalableFood } from '@/lib/food-scaling';
import { FoodEntryForm, type FoodFormData } from '@/components/FoodEntryForm';
import { MealTemplateSheet } from '@/components/MealTemplateSheet';
import { FoodEntry, FoodSource, FavoriteFood, MealTemplate, UserHealthProfile } from '@/lib/types';
import PhotoUpload, { type LabelAnalysisResult } from '@/components/PhotoUpload';
import { BarcodeScanner } from '@/components/BarcodeScanner';
import type { NormalizedProduct } from '@/lib/off';
import BottomNav from '@/components/BottomNav';
import { Toast, useToast } from '@/components/ui/Toast';
import { setUndoHint } from '@/lib/undo-hint';
import MedWarning from '@/components/MedWarning';
import { MedicalNotice } from '@/components/MedicalNotice';
import { getNutritionWarnings } from '@/lib/medication-rules';
import { screenFood } from '@/lib/recommend-safety';
import { instructionNotice, instructionsForText } from '@/lib/constraints';
import { useLanguage } from '@/contexts/LanguageContext';
import { partialMacroFields } from '@/lib/macros';
import { repeatEntry, recentForSlot, isMealSlot, guessSlotForTime } from '@/lib/meal-slots';

type MealType = FoodEntry['mealType'];
type Tab = 'photo' | 'manual' | 'recent' | 'barcode';

/**
 * What one "serving" in the stepper means for the current prefill:
 * 'perServing' → one portion (AI photo / per-serving label); 'per100g' →
 * 100 g of product (barcode / per-100g label), so amountG = servings × 100.
 */
type PortionBasis = 'perServing' | 'per100g';

function getTodayDate(): string {
  return todayJst();
}

function getCurrentTime(): string {
  return nowJstTime();
}

function buildTimestamp(date: string, time: string): string {
  // JST day + JST HH:MM -> ISO instant (ADR-008 P0-1: no 24 h shift before 09:00)
  return jstTimestamp(date, time);
}

/** Guess meal type from the current JST hour (same clock as the stored time). */
function guessMealType(): MealType {
  return guessSlotForTime(nowJstTime());
}

type FormData = FoodFormData;

// mealType here is only a placeholder: the real default is computed when the
// page mounts (emptyForm), not when the module loads — an open PWA reuses
// the module for hours, which froze the preselection at the load time.
const EMPTY_FORM: FormData = {
  name: '',
  mealType: 'breakfast',
  calories: '',
  protein: '',
  fat: '',
  carbs: '',
};

const SPEED_MODE_KEY = 'diet-tracker:speed-mode';

export default function AddPage() {
  const router = useRouter();
  const { t } = useLanguage();
  // Manual entry first (ADR-011): photo waits on the AI and is secondary.
  const [tab, setTab]                       = useState<Tab>('manual');
  const [form, setForm]                     = useState<FormData>(() => ({ ...EMPTY_FORM, mealType: guessMealType() }));
  const [errors, setErrors]                 = useState<Partial<FormData>>({});
  const [logTime, setLogTime]               = useState(getCurrentTime());
  const [recentFoods, setRecentFoods]       = useState<FoodEntry[]>([]);
  const [nutritionWarnings, setNutritionWarnings] = useState<string[]>([]);
  const [healthProfile, setHealthProfile]   = useState<UserHealthProfile | null>(null);
  const [speedMode, setSpeedMode]           = useState(false);
  const [servings, setServings]             = useState(1);
  // Per-serving nutrition base: scaling always multiplies this, never the
  // displayed (rounded) values, so stepping 1×→0.5×→1× is an exact round trip.
  // null = derive from the current fields on next scale (manual edits reset it;
  // sodium/fiber riding on the base are then lost — provenance is stale anyway).
  const baseNutritionRef = useRef<ScalableFood | null>(null);
  // Provenance of the current prefill (survives manual tweaks, like the old
  // sourceIsAi flag did). basis/servingG drive the amountG computed at submit.
  const [source, setSource]                 = useState<FoodSource>('manual');
  const [sourceId, setSourceId]             = useState<string | undefined>(undefined);
  const [basis, setBasis]                   = useState<PortionBasis>('perServing');
  const [servingG, setServingG]             = useState<number | undefined>(undefined);
  // True once any prefill landed — keeps the form visible even when a label
  // photo carried no product name (form.name === '', user types it).
  const [prefilled, setPrefilled]           = useState(false);
  const [photoMode, setPhotoMode]           = useState<'analyze-food' | 'analyze-label'>('analyze-food');
  const [favorites, setFavorites]           = useState<FavoriteFood[]>([]);
  const [showTemplates, setShowTemplates]   = useState(false);
  const toast = useToast();
  // /add?meal=<slot> (home slot ＋ / next step): the slot is fixed and its
  // previous foods are offered first (UX P0 slice 5). null = FAB entry.
  const [slotParam, setSlotParam]           = useState<MealType | null>(null);
  const [slotRecents, setSlotRecents]       = useState<FoodEntry[]>([]);
  // AI confidence of the current photo prefill; null for other sources.
  const [aiConfidence, setAiConfidence]     = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydration-safe client-only data load on mount
    setRecentFoods(getRecentFoods(6));
    const profile = getHealthProfile();
    setHealthProfile(profile);
    setNutritionWarnings(getNutritionWarnings(profile.healthConditions, profile.medications ?? []));
    setSpeedMode(localStorage.getItem(SPEED_MODE_KEY) === 'true');
    setFavorites(getFavoriteFoods());
    // Read once on mount (no useSearchParams → no Suspense boundary needed).
    const meal = new URLSearchParams(window.location.search).get('meal');
    if (isMealSlot(meal)) {
      setSlotParam(meal);
      setForm((f) => ({ ...f, mealType: meal }));
      setSlotRecents(recentForSlot(getAllFoodEntries(), meal, 3));
    }
  }, []);

  // Auto-refresh time when tab changes to manual so it's fresh
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh the timestamp when the user switches to manual entry
    if (tab === 'manual') setLogTime(getCurrentTime());
  }, [tab]);

  /**
   * Single entry point for ALL prefill paths (AI photo / barcode / label):
   * stores the unrounded per-unit base for exact rescaling, records the
   * provenance, and shows the base ×1 in the form fields (display rounding
   * via scaleFood so the fields match manual-entry precision).
   */
  const applyBaseNutrition = (
    name: string,
    base: ScalableFood,
    meta: { source: FoodSource; sourceId?: string; basis: PortionBasis; servingG?: number; confidence?: string },
  ) => {
    baseNutritionRef.current = base;
    setPrefilled(true);
    setAiConfidence(meta.confidence ?? null);
    setSource(meta.source);
    setSourceId(meta.sourceId);
    setBasis(meta.basis);
    setServingG(meta.servingG);
    setLogTime(getCurrentTime());
    setServings(1);
    const display = scaleFood(base, 1);
    setForm((prev) => ({
      ...prev,
      name,
      calories: String(display.calories),
      protein: String(display.protein),
      fat: String(display.fat),
      carbs: String(display.carbs),
    }));
  };

  const handleAnalysisComplete = (
    result: { name: string; calories: number; protein: number; fat: number; carbs: number; confidence?: string },
  ) => {
    applyBaseNutrition(result.name, {
      calories: result.calories,
      protein: result.protein,
      fat: result.fat,
      carbs: result.carbs,
    }, { source: 'ai', basis: 'perServing', confidence: result.confidence });
  };

  /** Barcode product: OFF values are per 100 g → the stepper counts 100 g units. */
  const handleProductFound = (product: NormalizedProduct, barcode: string) => {
    const displayName = product.brand ? `${product.name}（${product.brand}）` : product.name;
    applyBaseNutrition(displayName, { ...product.per100g }, {
      source: 'barcode',
      sourceId: barcode,
      basis: 'per100g',
      servingG: product.servingG,
    });
  };

  /** Label photo: transcription of the printed 栄養成分表示 → source 'ai'.
      The label photo is NOT attached to the entry (it is not a meal photo). */
  const handleLabelComplete = (label: LabelAnalysisResult) => {
    applyBaseNutrition(label.name ?? form.name, {
      calories: label.calories,
      protein: label.protein,
      fat: label.fat,
      carbs: label.carbs,
      ...(label.sodiumMg != null ? { sodiumMg: label.sodiumMg } : {}),
      ...(label.fiberG != null ? { fiberG: label.fiberG } : {}),
    }, {
      source: 'ai',
      basis: label.basis === 'per100g' ? 'per100g' : 'perServing',
      servingG: label.servingG,
      confidence: label.confidence,
    });
  };

  // DB columns are NUMERIC(6,1) — reject anything that can't round-trip.
  const MAX_NUTRITION_VALUE = 99999;

  const isInvalidNutrition = (raw: string): boolean => {
    const v = Number(raw);
    return raw === '' || !Number.isFinite(v) || v < 0 || v > MAX_NUTRITION_VALUE;
  };

  const validate = (): boolean => {
    const newErrors: Partial<FormData> = {};
    if (!form.name.trim())                 newErrors.name     = t.nameRequiredError;
    if (isInvalidNutrition(form.calories)) newErrors.calories = t.numberRequiredError;
    // P/F/C are optional (ADR-011): blank is fine, a typed value must be valid.
    if (form.protein !== '' && isInvalidNutrition(form.protein)) newErrors.protein = t.numberRequiredError;
    if (form.fat     !== '' && isInvalidNutrition(form.fat))     newErrors.fat     = t.numberRequiredError;
    if (form.carbs   !== '' && isInvalidNutrition(form.carbs))   newErrors.carbs   = t.numberRequiredError;
    // All-or-nothing (029): a partly typed P/F/C would be stored as
    // placeholders, so the typed values would be lost. Ask for the rest.
    const missing = partialMacroFields({ protein: form.protein !== '', fat: form.fat !== '', carbs: form.carbs !== '' });
    for (const k of missing ?? []) newErrors[k] = t.macrosAllOrNoneError;
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const changeServings = (next: number) => {
    if (next === servings) return;
    setForm((prev) => {
      const nums = [prev.calories, prev.protein, prev.fat, prev.carbs].map(Number);
      if (nums.some((v) => !Number.isFinite(v)) || nums.every((v) => v === 0)) return prev;
      // Re-derive the per-serving base from the current fields (exact division,
      // no rounding) after a manual edit invalidated it.
      if (!baseNutritionRef.current) {
        baseNutritionRef.current = {
          calories: nums[0] / servings,
          protein: nums[1] / servings,
          fat: nums[2] / servings,
          carbs: nums[3] / servings,
        };
      }
      const scaled = scaleFood(baseNutritionRef.current, next);
      return {
        ...prev,
        calories: String(scaled.calories),
        protein: String(scaled.protein),
        fat: String(scaled.fat),
        carbs: String(scaled.carbs),
      };
    });
    setServings(next);
  };

  const toggleSpeedMode = () => {
    const next = !speedMode;
    setSpeedMode(next);
    localStorage.setItem(SPEED_MODE_KEY, String(next));
  };

  const handleSubmit = () => {
    if (!validate()) return;
    // Sodium/fiber ride on the prefill base (barcode/label) and scale with the
    // stepper; a manual field edit nulled the base, so they are simply omitted.
    const scaledBase = baseNutritionRef.current
      ? scaleFood(baseNutritionRef.current, servings)
      : null;
    const amountG =
      basis === 'per100g' ? Math.round(servings * 100)
      : servingG != null ? Math.round(servings * servingG)
      : undefined;
    const entry: FoodEntry = {
      id: crypto.randomUUID(),
      date: getTodayDate(),
      mealType: form.mealType,
      name: form.name.trim(),
      calories: Math.round(Number(form.calories)),
      protein:  Math.round(Number(form.protein) * 10) / 10,
      fat:      Math.round(Number(form.fat)     * 10) / 10,
      carbs:    Math.round(Number(form.carbs)   * 10) / 10,
      // All-or-nothing: any blank P/F/C → the three are placeholders (029).
      macrosEntered: form.protein !== '' && form.fat !== '' && form.carbs !== '',
      // No photoDataUrl: the photo is preview-only and never persisted
      // (ADR-008 P0-2 — base64 photos filled the localStorage quota).
      addedAt: buildTimestamp(getTodayDate(), logTime),
      servings,
      ...(basis === 'per100g' ? { servingUnit: '100g' } : {}),
      ...(amountG != null ? { amountG } : {}),
      source,
      ...(sourceId != null ? { sourceId } : {}),
      ...(scaledBase?.sodiumMg != null ? { sodiumMg: scaledBase.sodiumMg } : {}),
      ...(scaledBase?.fiberG != null ? { fiberG: scaledBase.fiberG } : {}),
    };
    void addFoodEntry(entry);
    refreshRecents();
    afterAdd([entry.id], entry.name);
    if (speedMode) {
      setForm({ ...EMPTY_FORM, mealType: form.mealType });
      setServings(1);
      baseNutritionRef.current = null;
      setPrefilled(false);
      setSource('manual');
      setSourceId(undefined);
      setBasis('perServing');
      setServingG(undefined);
      setAiConfidence(null);
    }
  };

  /** Re-read both suggestion lists after an add / undo (speed mode stays here). */
  const refreshRecents = () => {
    setRecentFoods(getRecentFoods(6));
    if (slotParam) setSlotRecents(recentForSlot(getAllFoodEntries(), slotParam, 3));
  };

  /**
   * Every add is undoable for 5 s (UX P0 slice 3). Speed mode stays here and
   * shows the Undo toast itself; otherwise the dashboard shows it after the
   * redirect (lib/undo-hint.ts).
   */
  const afterAdd = (ids: string[], name: string) => {
    const label = t.loggedToast.replace('{name}', name);
    if (speedMode) {
      toast.show(`✓ ${label}`, {
        label: t.undo,
        onClick: () => {
          for (const id of ids) void removeFoodEntry(id);
          refreshRecents();
          toast.show(t.undoDone);
        },
      });
      return;
    }
    setUndoHint(ids, label);
    router.push('/dashboard');
  };

  const handleQuickAdd = (recent: FoodEntry, slot: MealType = slotParam ?? guessMealType()) => {
    const entry = repeatEntry(recent, slot, getTodayDate(), buildTimestamp(getTodayDate(), getCurrentTime()), crypto.randomUUID());
    void addFoodEntry(entry);
    refreshRecents();
    afterAdd([entry.id], entry.name);
  };

  const handleFavoriteAdd = (fav: FavoriteFood) => {
    const id = crypto.randomUUID();
    void addFoodEntry({
      id,
      date: getTodayDate(),
      mealType: slotParam ?? guessMealType(),
      name: fav.name,
      calories: fav.calories,
      protein: fav.protein,
      fat: fav.fat,
      carbs: fav.carbs,
      addedAt: buildTimestamp(getTodayDate(), getCurrentTime()),
      source: 'db',
      sourceId: fav.sourceId ?? `favorite:${fav.id}`,
    });
    refreshRecents();
    afterAdd([id], fav.name);
  };

  const updateField = (field: keyof FormData, value: string) => {
    // A manual edit redefines the nutrition at the CURRENT servings; the
    // per-serving base is re-derived on the next servings change.
    if (field === 'calories' || field === 'protein' || field === 'fat' || field === 'carbs') {
      baseNutritionRef.current = null;
    }
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  // Photo/barcode tabs show the form once a prefill landed (name may be empty
  // when a label photo has no visible product name — the user types it then).
  const showForm =
    tab === 'manual' ||
    ((tab === 'photo' || tab === 'barcode') && (form.name !== '' || prefilled));

  const mealTypeLabels: Record<MealType, string> = {
    breakfast: t.breakfast,
    lunch:     t.lunch,
    dinner:    t.dinner,
    snack:     t.snack,
  };

  /** Warnings about the food being entered — always visible, never collapsed. */
  const foodWarnings = useMemo(
    () => (healthProfile && form.name.trim()
      ? [...new Set([
          ...instructionsForText(form.name, 'food', getInstructions()).map(instructionNotice),
          ...screenFood(form.name, healthProfile).notes.map((n) => n.message),
        ])]
      : []),
    [form.name, healthProfile],
  );

  return (
    <div className="max-w-md lg:max-w-2xl mx-auto pb-28 lg:pb-8 px-4 lg:px-6 bg-[var(--background)] min-h-screen">
      {/* Quick-add / speed-mode success toast */}
      <Toast message={toast.message} action={toast.action} />

      {/* ── Med / condition warnings ─────────────── */}
      {nutritionWarnings.length > 0 && (
        <div className="pt-4">
          <MedWarning warnings={nutritionWarnings} type="food" collapseAfter={2} />
        </div>
      )}

      <MedicalNotice className="pt-4" />

      {/* ── Header ──────────────────────────────── */}
      <div className="pt-4 pb-3 flex items-center justify-between">
        <h1 className="text-2xl font-black text-fg tracking-tight">{t.addMeal}</h1>
        <div className="flex items-center gap-2">
          {/* Saved meals (templates) */}
          <button
            onClick={() => setShowTemplates(true)}
            title={t.mealTemplatesLabel}
            aria-label={t.mealTemplatesLabel}
            className="flex items-center justify-center min-w-11 min-h-11 rounded-xl text-xs font-bold bg-surface-2 text-faint border border-line-strong transition-all duration-200 hover:text-fg"
          >
            <BookmarkPlus size={16} aria-hidden />
          </button>
          {/* Speed Mode toggle */}
          <button
            onClick={toggleSpeedMode}
            title={t.speedModeDesc}
            className={`
              flex items-center gap-1.5 px-3 min-h-11 rounded-xl text-xs font-bold
              transition-all duration-200
              ${speedMode
                ? 'bg-ai-soft text-ai border border-ai/30'
                : 'bg-surface-2 text-faint border border-line-strong'}
            `}
          >
            <Zap size={11} className={speedMode ? 'text-ai' : ''} />
            {t.speedMode}
          </button>
          <div className="flex items-center gap-1.5 text-xs text-faint font-medium">
            <Clock size={12} />
            <span>{mealTypeLabels[slotParam ?? guessMealType()]}</span>
          </div>
        </div>
      </div>

      {/* ── This slot's previous foods (/add?meal=…) ── */}
      {slotParam && slotRecents.length > 0 && (
        <section className="mb-4" data-testid="slot-recents" aria-labelledby="slot-recents-title">
          <h2 id="slot-recents-title" className="text-xs font-bold text-faint uppercase tracking-widest mb-2">
            {t.slotSuggestTitle.replace('{slot}', mealTypeLabels[slotParam])}
          </h2>
          <ul className="bg-card rounded-2xl shadow-card border border-line divide-y divide-line overflow-hidden">
            {slotRecents.map((food) => (
              <li key={food.id}>
                <button
                  type="button"
                  onClick={() => handleQuickAdd(food, slotParam)}
                  className="w-full flex items-center gap-3 min-h-12 px-4 text-left hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
                >
                  <span className="flex-1 min-w-0 text-sm font-bold text-fg truncate">{food.name}</span>
                  <span className="text-xs text-faint tabular-nums whitespace-nowrap">{food.calories} kcal</span>
                  <span className="text-lg font-black text-brand leading-none" aria-hidden="true">＋</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Frequently Logged pills (always visible) ── */}
      {recentFoods.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-bold text-faint uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <Zap size={11} className="text-yellow-500" />
            {t.frequentlyLogged}
          </p>
          <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-1 px-1 pb-1">
            {recentFoods.map((food) => (
              <button
                key={food.id}
                onClick={() => handleQuickAdd(food)}
                className="
                  flex-shrink-0 flex items-center gap-2
                  bg-card
                  border border-line
                  hover:border-brand-400 dark:hover:border-brand-600
                  hover:bg-brand-50 dark:hover:bg-brand-900/20
                  rounded-full px-3 py-2
                  shadow-card
                  hover:scale-[1.03] active:scale-[0.97]
                  transition-all duration-200
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
                "
              >
                <span className="text-xs font-semibold text-muted max-w-[80px] truncate">
                  {food.name}
                </span>
                <span className="text-[10px] font-medium text-faint whitespace-nowrap">
                  {food.calories}kcal
                </span>
                <span className="text-xs font-black text-brand leading-none">＋</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Tabs ────────────────────────────────── */}
      <div role="tablist" className="flex bg-surface-2 rounded-2xl p-1 mb-4">
        {([
          { id: 'manual'  as Tab, label: t.tabManual,  icon: PenLine },
          { id: 'photo'   as Tab, label: t.tabPhoto,   icon: Camera },
          { id: 'barcode' as Tab, label: t.tabBarcode, icon: ScanBarcode },
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`
              flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold
              transition-all duration-200
              ${tab === id
                ? 'bg-card text-fg shadow-sm'
                : 'text-faint hover:text-fg'}
            `}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
        {recentFoods.length > 0 && (
          <button
            onClick={() => setTab('recent')}
            className={`
              flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-semibold
              transition-all duration-200
              ${tab === 'recent'
                ? 'bg-card text-fg shadow-sm'
                : 'text-faint hover:text-fg'}
            `}
          >
            <Clock size={15} />
            {t.tabRecent}
          </button>
        )}
      </div>

      {/* ── Recent tab ──────────────────────────── */}
      {tab === 'recent' && (
        <div className="bg-card rounded-2xl shadow-card border border-line p-4 mb-4">
          <h2 className="text-sm font-bold text-muted mb-3">{t.recentFoods}</h2>
          {recentFoods.length === 0 ? (
            <p className="text-sm text-faint text-center py-4">{t.noRecentFoods}</p>
          ) : (
            <div className="space-y-2">
              {recentFoods.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleQuickAdd(item)}
                  className="
                    w-full flex items-center justify-between p-3.5
                    bg-surface-2
                    hover:bg-brand-50 dark:hover:bg-brand-900/20
                    rounded-2xl transition-all duration-200
                    text-left
                    hover:scale-[1.01] active:scale-[0.99]
                    border border-transparent hover:border-brand-200 dark:hover:border-brand-800
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
                  "
                >
                  <div>
                    <p className="text-sm font-bold text-fg">{item.name}</p>
                    <p className="text-xs text-faint mt-0.5">
                      {item.calories}kcal · P{item.protein}g · F{item.fat}g · C{item.carbs}g
                    </p>
                  </div>
                  <span className="text-xl font-black text-brand">＋</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Favorites pills ─────────────────────── */}
      {favorites.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-bold text-faint uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <Heart size={11} className="text-pink-500 fill-current" aria-hidden />
            {t.favoritesLabel}
          </p>
          <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-1 px-1 pb-1">
            {favorites.map((fav) => (
              <button
                key={fav.id}
                onClick={() => handleFavoriteAdd(fav)}
                className="
                  flex-shrink-0 flex items-center gap-2
                  bg-card
                  border border-line
                  hover:border-pink-300 dark:hover:border-pink-700
                  rounded-full px-3 py-2
                  shadow-card
                  hover:scale-[1.03] active:scale-[0.97]
                  transition-all duration-200
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]
                "
              >
                <span className="text-xs font-semibold text-muted max-w-[80px] truncate">
                  {fav.name}
                </span>
                <span className="text-[10px] font-medium text-faint whitespace-nowrap">
                  {fav.calories}kcal
                </span>
                <span className="text-xs font-black text-brand leading-none">＋</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Photo tab (meal estimate / nutrition-label transcription) ── */}
      {tab === 'photo' && (
        <div className="bg-card rounded-2xl shadow-card border border-line p-4 mb-4">
          <div role="tablist" className="flex bg-surface-2 rounded-xl p-1 mb-3">
            {([
              { id: 'analyze-food'  as const, label: t.mealPhotoToggle },
              { id: 'analyze-label' as const, label: t.labelPhotoToggle },
            ]).map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setPhotoMode(id)}
                aria-pressed={photoMode === id}
                className={`
                  flex-1 py-2 rounded-lg text-xs font-semibold transition-all duration-200
                  ${photoMode === id ? 'bg-card text-fg shadow-sm' : 'text-faint hover:text-fg'}
                `}
              >
                {label}
              </button>
            ))}
          </div>
          {/* key remounts on toggle so a meal preview never gets label-analyzed */}
          <PhotoUpload
            key={photoMode}
            mode={photoMode}
            onAnalysisComplete={handleAnalysisComplete}
            onLabelComplete={handleLabelComplete}
          />
        </div>
      )}

      {/* ── Barcode tab ─────────────────────────── */}
      {tab === 'barcode' && (
        <div className="bg-card rounded-2xl shadow-card border border-line p-4 mb-4">
          <BarcodeScanner onProduct={handleProductFound} />
        </div>
      )}

      {/* ── Entry form ──────────────────────────── */}
      {showForm && (
        <FoodEntryForm
          form={form}
          errors={errors}
          logTime={logTime}
          servings={servings}
          mealTypeLabels={mealTypeLabels}
          showConfirmHeading={tab === 'photo'}
          lowConfidence={source === 'ai' && (aiConfidence === 'low' || aiConfidence === 'medium')}
          foodWarnings={foodWarnings}
          t={t}
          onUpdateField={updateField}
          onLogTimeChange={setLogTime}
          onServingsChange={changeServings}
          onSubmit={handleSubmit}
        />
      )}

      {/* ── Saved meals sheet ───────────────────── */}
      <MealTemplateSheet
        open={showTemplates}
        onClose={() => setShowTemplates(false)}
        onLogged={(_tmpl: MealTemplate) => toast.show(`✓ ${t.templateLoggedToast}`)}
      />

      <BottomNav />
    </div>
  );
}
