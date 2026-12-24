/**
 * Fixed candidate catalogue for the rule-based recommender
 * (lib/recommend-rules.ts). No LLM: every candidate and every number below
 * comes from a citable table, so a recommendation can be reproduced and
 * explained.
 *
 * Foods — 日本食品標準成分表 2020年版（八訂）, 第2章 本表, per 100 g edible
 * portion (文部科学省, file 20201225-mxt_kagsei-mext_01110_012.xlsx, sheet
 * 「表全体」, updated 2021-12-28; SHA-256 ae54da2f…c4d). Values were extracted
 * by script from that file, not typed by hand. `estimated: true` marks a row
 * whose table value is in parentheses (推定値).
 *
 * Portion sizes (grams) are ASSUMPTIONS for a typical single serving and are
 * stated on every candidate so they can be challenged.
 *
 * Exercises — 改訂版『身体活動のメッツ（METs）表』, 国立健康・栄養研究所
 * 2012-04-11 (nibiohn.go.jp/eiken/programs/2011mets.pdf, SHA-256 9b16c18d…1b62),
 * a translation of Ainsworth et al. 2011 Compendium of Physical Activities,
 * Med Sci Sports Exerc 43(8):1575-81. `code` is the Compendium activity code.
 */

export interface FctRow {
  name: string;
  /** Energy, kcal per 100 g. */
  kcal: number;
  /** Protein (PROT-), g per 100 g. */
  proteinG: number;
  /** 食塩相当量 (NACL_EQ), g per 100 g. */
  saltG: number;
  estimated?: true;
}

export const FCT_ROWS: Readonly<Record<string, FctRow>> = {
  '01088': { name: 'こめ ［水稲めし］ 精白米 うるち米', kcal: 156, proteinG: 2.5, saltG: 0 },
  '10139': { name: '＜魚類＞ （さけ・ます類） しろさけ 塩ざけ', kcal: 183, proteinG: 22.4, saltG: 1.8 },
  '11288': { name: '＜鳥肉類＞ にわとり ［若どり・主品目］ むね 皮なし 焼き', kcal: 177, proteinG: 38.8, saltG: 0.2 },
  '06264': { name: 'ブロッコリー 花序 ゆで', kcal: 30, proteinG: 3.9, saltG: 0 },
  '04046': { name: 'だいず ［納豆類］ 糸引き納豆', kcal: 190, proteinG: 16.5, saltG: 0 },
  '04032': { name: 'だいず ［豆腐・油揚げ類］ 木綿豆腐', kcal: 73, proteinG: 7, saltG: 0 },
  '12005': { name: '鶏卵 全卵 ゆで', kcal: 134, proteinG: 12.5, saltG: 0.3 },
  '01026': { name: 'こむぎ ［パン類］ 角形食パン 食パン', kcal: 248, proteinG: 8.9, saltG: 1.2 },
  '13003': { name: '＜牛乳及び乳製品＞ （液状乳類） 普通牛乳', kcal: 61, proteinG: 3.3, saltG: 0.1 },
  '13025': { name: '＜牛乳及び乳製品＞ （発酵乳・乳酸菌飲料） ヨーグルト 全脂無糖', kcal: 56, proteinG: 3.6, saltG: 0.1 },
  '07107': { name: 'バナナ 生', kcal: 93, proteinG: 1.1, saltG: 0 },
  '01004': { name: 'えんばく オートミール', kcal: 350, proteinG: 13.7, saltG: 0 },
  '10164': { name: '＜魚類＞ （さば類） 缶詰 水煮', kcal: 174, proteinG: 20.9, saltG: 0.9 },
  '01191': { name: 'こむぎ ［即席めん類］ 中華スタイル即席カップめん 油揚げ しょうゆ味 乾 （添付調味料等を含むもの）', kcal: 417, proteinG: 10, saltG: 6.3 },
  '01057': { name: 'こむぎ ［即席めん類］ 即席中華めん 油揚げ 乾 （添付調味料等を含むもの）', kcal: 439, proteinG: 10.1, saltG: 5.6 },
  '11176': { name: '＜畜肉類＞ ぶた ［ハム類］ ロースハム ロースハム', kcal: 211, proteinG: 18.6, saltG: 2.3 },
  '11186': { name: '＜畜肉類＞ ぶた ［ソーセージ類］ ウインナーソーセージ ウインナーソーセージ', kcal: 319, proteinG: 11.5, saltG: 1.9 },
  '13040': { name: '＜牛乳及び乳製品＞ （チーズ類） プロセスチーズ', kcal: 313, proteinG: 22.7, saltG: 2.8 },
  '06016': { name: 'えだまめ ゆで', kcal: 118, proteinG: 11.5, saltG: 0 },
  '07062': { name: '（かんきつ類） グレープフルーツ 白肉種 砂じょう 生', kcal: 40, proteinG: 0.9, saltG: 0 },
  '07029': { name: '（かんきつ類） うんしゅうみかん 砂じょう 普通 生', kcal: 49, proteinG: 0.7, saltG: 0 },
  '07148': { name: 'りんご 皮なし 生', kcal: 53, proteinG: 0.1, saltG: 0 },
  '01111': { name: 'こめ ［うるち米製品］ おにぎり', kcal: 170, proteinG: 2.7, saltG: 0.5 },
  '07022': { name: 'うめ 梅干し 塩漬', kcal: 29, proteinG: 0.9, saltG: 18.2 },
  '10007': { name: '＜魚類＞ （あじ類） まあじ 開き干し 焼き', kcal: 194, proteinG: 24.6, saltG: 2 },
  '11049': { name: '＜畜肉類＞ うし ［乳用肥育牛肉］ もも 皮下脂肪なし 焼き', kcal: 227, proteinG: 28, saltG: 0.2 },
  '02007': { name: '＜いも類＞ （さつまいも類） さつまいも 塊根 皮なし 蒸し', kcal: 131, proteinG: 1.2, saltG: 0 },
  '18002': { name: '中国料理 点心類 ぎょうざ', kcal: 209, proteinG: 6.9, saltG: 1.2, estimated: true },
};

export type MealKind = 'meal' | 'snack';

export interface FoodCandidate {
  id: string;
  name: string;
  /** Human-readable portion, shown next to the name. */
  portion: string;
  kind: MealKind;
  /** Food-table rows and the grams of each (portion assumption). */
  components: ReadonlyArray<{ code: string; grams: number }>;
  /** Rough preparation time in minutes (assumption) — feeds "ease". */
  prepMin: number;
  /**
   * Words an "avoid this food" instruction can match, besides the name
   * (e.g. 'グレープフルーツ', '納豆'). Matched after Japanese normalisation.
   */
  tags: readonly string[];
}

export const FOOD_CANDIDATES: readonly FoodCandidate[] = [
  { id: 'salmon-rice', name: '塩ざけとごはん', portion: '塩ざけ 80 g・ごはん 150 g', kind: 'meal', prepMin: 10,
    components: [{ code: '10139', grams: 80 }, { code: '01088', grams: 150 }], tags: ['さけ', '鮭', '魚'] },
  { id: 'chicken-rice-broccoli', name: '鶏むね肉の焼き物とごはん・ブロッコリー', portion: '鶏むね(皮なし) 100 g・ごはん 150 g・ブロッコリー 80 g', kind: 'meal', prepMin: 20,
    components: [{ code: '11288', grams: 100 }, { code: '01088', grams: 150 }, { code: '06264', grams: 80 }], tags: ['鶏', 'とり', '肉', 'ブロッコリー'] },
  { id: 'natto-rice', name: '納豆ごはん', portion: '納豆 40 g(たれを除く)・ごはん 150 g', kind: 'meal', prepMin: 2,
    components: [{ code: '04046', grams: 40 }, { code: '01088', grams: 150 }], tags: ['納豆', 'なっとう', '大豆'] },
  { id: 'tofu-rice', name: '冷ややっこ(木綿)とごはん', portion: '木綿豆腐 150 g・ごはん 150 g(しょうゆを除く)', kind: 'meal', prepMin: 3,
    components: [{ code: '04032', grams: 150 }, { code: '01088', grams: 150 }], tags: ['豆腐', 'とうふ', '大豆'] },
  { id: 'toast-milk', name: 'トーストと牛乳', portion: '食パン 6枚切1枚 60 g・牛乳 200 g', kind: 'meal', prepMin: 3,
    components: [{ code: '01026', grams: 60 }, { code: '13003', grams: 200 }], tags: ['パン', '牛乳', '乳'] },
  { id: 'ham-toast', name: 'ハムトースト', portion: '食パン 60 g・ロースハム 30 g', kind: 'meal', prepMin: 5,
    components: [{ code: '01026', grams: 60 }, { code: '11176', grams: 30 }], tags: ['パン', 'ハム', '豚', '肉'] },
  { id: 'oatmeal-milk', name: 'オートミールの牛乳がけ', portion: 'オートミール 30 g・牛乳 200 g', kind: 'meal', prepMin: 3,
    components: [{ code: '01004', grams: 30 }, { code: '13003', grams: 200 }], tags: ['オートミール', '牛乳', '乳'] },
  { id: 'mackerel-rice', name: 'さば水煮缶とごはん', portion: 'さば水煮缶 150 g・ごはん 150 g', kind: 'meal', prepMin: 2,
    components: [{ code: '10164', grams: 150 }, { code: '01088', grams: 150 }], tags: ['さば', '鯖', '魚'] },
  { id: 'aji-rice', name: 'あじの開き(焼き)とごはん', portion: 'あじ開き干し 70 g・ごはん 150 g', kind: 'meal', prepMin: 10,
    components: [{ code: '10007', grams: 70 }, { code: '01088', grams: 150 }], tags: ['あじ', '鯵', '魚', '干物'] },
  { id: 'beef-rice', name: '牛もも肉の焼き物とごはん', portion: '牛もも(脂なし) 100 g・ごはん 150 g', kind: 'meal', prepMin: 15,
    components: [{ code: '11049', grams: 100 }, { code: '01088', grams: 150 }], tags: ['牛', '肉'] },
  { id: 'wiener-rice', name: 'ウインナーとごはん', portion: 'ウインナー 4本 80 g・ごはん 150 g', kind: 'meal', prepMin: 5,
    components: [{ code: '11186', grams: 80 }, { code: '01088', grams: 150 }], tags: ['ウインナー', 'ソーセージ', '豚', '肉'] },
  { id: 'umeboshi-onigiri', name: '梅干しおにぎり', portion: 'おにぎり 110 g・梅干し 8 g', kind: 'meal', prepMin: 1,
    components: [{ code: '01111', grams: 110 }, { code: '07022', grams: 8 }], tags: ['おにぎり', '梅干し', 'うめ', '米'] },
  { id: 'cup-noodle-shoyu', name: 'カップめん(しょうゆ味)', portion: '1個 乾 75 g(スープ全量)', kind: 'meal', prepMin: 3,
    components: [{ code: '01191', grams: 75 }], tags: ['ラーメン', 'カップめん', 'カップ麺', '麺'] },
  { id: 'instant-ramen', name: 'インスタントラーメン', portion: '1袋 乾 90 g(スープ全量)', kind: 'meal', prepMin: 5,
    components: [{ code: '01057', grams: 90 }], tags: ['ラーメン', 'インスタント', '麺'] },
  { id: 'gyoza-rice', name: 'ぎょうざとごはん', portion: 'ぎょうざ 6個 150 g・ごはん 150 g(たれを除く)', kind: 'meal', prepMin: 10,
    components: [{ code: '18002', grams: 150 }, { code: '01088', grams: 150 }], tags: ['ぎょうざ', '餃子', '豚', '肉'] },
  { id: 'boiled-eggs', name: 'ゆで卵 2個', portion: '100 g', kind: 'snack', prepMin: 12,
    components: [{ code: '12005', grams: 100 }], tags: ['卵', 'たまご'] },
  { id: 'yogurt-banana', name: 'ヨーグルトとバナナ', portion: '無糖ヨーグルト 100 g・バナナ 100 g', kind: 'snack', prepMin: 1,
    components: [{ code: '13025', grams: 100 }, { code: '07107', grams: 100 }], tags: ['ヨーグルト', 'バナナ', '乳'] },
  { id: 'edamame', name: '枝豆', portion: 'ゆで 80 g', kind: 'snack', prepMin: 5,
    components: [{ code: '06016', grams: 80 }], tags: ['枝豆', 'えだまめ', '大豆'] },
  { id: 'cheese', name: 'プロセスチーズ', portion: '20 g', kind: 'snack', prepMin: 0,
    components: [{ code: '13040', grams: 20 }], tags: ['チーズ', '乳'] },
  { id: 'grapefruit', name: 'グレープフルーツ', portion: '半分 150 g', kind: 'snack', prepMin: 3,
    components: [{ code: '07062', grams: 150 }], tags: ['グレープフルーツ', '柑橘', 'かんきつ'] },
  { id: 'mikan', name: 'みかん 2個', portion: '150 g', kind: 'snack', prepMin: 1,
    components: [{ code: '07029', grams: 150 }], tags: ['みかん', '柑橘', 'かんきつ'] },
  { id: 'apple', name: 'りんご 半分', portion: '100 g', kind: 'snack', prepMin: 2,
    components: [{ code: '07148', grams: 100 }], tags: ['りんご'] },
  { id: 'sweet-potato', name: '蒸しさつまいも', portion: '150 g', kind: 'snack', prepMin: 2,
    components: [{ code: '02007', grams: 150 }], tags: ['さつまいも', 'いも'] },
];

export interface FoodNutrition {
  kcal: number;
  proteinG: number;
  saltG: number;
  /** True when any component row is a table estimate (推定値). */
  estimated: boolean;
}

/** Sum the food-table rows of a candidate (rounded: kcal 1, g 0.1). */
export function nutritionOf(c: FoodCandidate): FoodNutrition {
  let kcal = 0;
  let protein = 0;
  let salt = 0;
  let estimated = false;
  for (const { code, grams } of c.components) {
    const row = FCT_ROWS[code];
    if (!row) throw new Error(`unknown food-table code ${code} in ${c.id}`);
    const f = grams / 100;
    kcal += row.kcal * f;
    protein += row.proteinG * f;
    salt += row.saltG * f;
    if (row.estimated) estimated = true;
  }
  return {
    kcal: Math.round(kcal),
    proteinG: Math.round(protein * 10) / 10,
    saltG: Math.round(salt * 10) / 10,
    estimated,
  };
}

export type ExerciseKind = 'strength' | 'cardio' | 'flexibility';

export interface ExerciseCandidate {
  id: string;
  name: string;
  /** Compendium activity code (2011). */
  code: string;
  /** METs from the 2012 Japanese METs table. */
  mets: number;
  /** Suggested duration in minutes (assumption). */
  minutes: number;
  category: ExerciseKind;
  /** Needs a gym or machine (stationary bike, weights). */
  needsGym: boolean;
}

export const EXERCISE_CANDIDATES: readonly ExerciseCandidate[] = [
  { id: 'walk-moderate', name: 'ウォーキング(ふつうの速さ)', code: '17190', mets: 3.5, minutes: 30, category: 'cardio', needsGym: false },
  { id: 'walk-brisk', name: '早歩き', code: '17200', mets: 4.3, minutes: 30, category: 'cardio', needsGym: false },
  { id: 'walk-very-brisk', name: 'とても速い歩き', code: '17220', mets: 5.0, minutes: 20, category: 'cardio', needsGym: false },
  { id: 'jogging', name: 'ジョギング', code: '12020', mets: 7.0, minutes: 20, category: 'cardio', needsGym: false },
  { id: 'stairs-slow', name: '階段をゆっくり上る', code: '17133', mets: 4.0, minutes: 10, category: 'cardio', needsGym: false },
  { id: 'bike-light', name: 'エアロバイク(軽い)', code: '02011', mets: 3.5, minutes: 30, category: 'cardio', needsGym: true },
  { id: 'bike-moderate', name: 'エアロバイク(ふつう)', code: '02017', mets: 4.8, minutes: 30, category: 'cardio', needsGym: true },
  { id: 'circuit-vigorous', name: 'HIIT・サーキット(きつい)', code: '02040', mets: 8.0, minutes: 20, category: 'cardio', needsGym: false },
  { id: 'circuit-moderate', name: 'サーキットトレーニング(ふつう)', code: '02035', mets: 4.3, minutes: 20, category: 'strength', needsGym: false },
  { id: 'calisthenics-moderate', name: '腕立て・ランジなどの自重トレーニング', code: '02022', mets: 3.8, minutes: 15, category: 'strength', needsGym: false },
  { id: 'calisthenics-light', name: '腹筋・クランチ(軽め)', code: '02024', mets: 2.8, minutes: 10, category: 'strength', needsGym: false },
  { id: 'squat', name: 'スクワット', code: '02052', mets: 5.0, minutes: 10, category: 'strength', needsGym: false },
  { id: 'weights-multi', name: 'マシン・ダンベルの複数種目(8〜15回)', code: '02054', mets: 3.5, minutes: 30, category: 'strength', needsGym: true },
  { id: 'weights-vigorous', name: '高重量のウェイトトレーニング', code: '02050', mets: 6.0, minutes: 30, category: 'strength', needsGym: true },
  { id: 'stretch', name: 'ストレッチ', code: '02101', mets: 2.3, minutes: 15, category: 'flexibility', needsGym: false },
  { id: 'yoga-hatha', name: 'ヨガ(ハタ)', code: '02150', mets: 2.5, minutes: 20, category: 'flexibility', needsGym: false },
  { id: 'pilates', name: 'ピラティス', code: '02105', mets: 3.0, minutes: 20, category: 'flexibility', needsGym: false },
  { id: 'tai-chi', name: '太極拳', code: '15670', mets: 3.0, minutes: 20, category: 'flexibility', needsGym: false },
];
