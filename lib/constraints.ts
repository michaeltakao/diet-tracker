/**
 * User-registered instructions ("avoid natto — my doctor said so") and how
 * they exclude items from the fixed catalogue (lib/candidates.ts).
 *
 * The app makes no medical judgement here: it never derives an instruction
 * from a drug or condition name. It only answers "does this catalogue item
 * match the words the user registered?", by ingredient. Matching errs on the
 * side of excluding too much: processed foods count as containing the
 * allergens they commonly contain.
 */
import { EXERCISE_CANDIDATES, FOOD_CANDIDATES, nutritionOf } from '@/lib/candidates';
import { normalizeJaText } from '@/lib/ja-normalize';

export type ItemKind = 'food' | 'exercise';
export type InstructedBy = 'doctor' | 'pharmacist' | 'self';

export interface UserInstruction {
  id: string;
  kind: ItemKind;
  /** What to avoid, in the user's words. */
  target: string;
  by: InstructedBy;
  /** Catalogue items the user ticked by hand, besides the text matches. */
  itemIds: string[];
  createdAt: string;
}

export const INSTRUCTED_BY_LABEL: Readonly<Record<InstructedBy, string>> = {
  doctor: '医師の指示', pharmacist: '薬剤師の指示', self: '自分で設定',
};

export const FOOD_PRESETS = ['グレープフルーツ', '納豆', '乳製品', '卵', '小麦', '大豆', '魚', '肉', '塩分の多い食品'] as const;
export const EXERCISE_PRESETS = ['激しい運動', '筋トレ', '高重量', '走る運動', 'ジャンプ', 'スクワット', '腹筋', '階段'] as const;

/** Assumption: "high-salt" = 2 g or more of salt per serving in the catalogue. */
export const HIGH_SALT_G = 2;
/** Vigorous intensity = 6 METs or more (the usual cut-off for the METs table). */
export const VIGOROUS_METS = 6;

interface Group {
  /** Words a user may write for this group. */
  words: readonly string[];
  ids: readonly string[];
}

const NOODLES = ['cup-noodle-shoyu', 'instant-ramen'];
/** Packaged foods whose ingredient list commonly includes egg, milk and soy. */
const PROCESSED = ['ham-toast', 'wiener-rice', 'gyoza-rice', ...NOODLES];
const BREAD = ['toast-milk', 'ham-toast'];
const MEAT = ['chicken-rice-broccoli', 'beef-rice', ...PROCESSED];
const DAIRY = ['toast-milk', 'oatmeal-milk', 'yogurt-banana', 'cheese', ...PROCESSED];
const EGG = ['boiled-eggs', ...BREAD, ...PROCESSED];
const WHEAT = [...BREAD, 'gyoza-rice', ...NOODLES];
const SOY = ['natto-rice', 'tofu-rice', 'edamame', ...BREAD, ...PROCESSED];
const FISH = ['salmon-rice', 'mackerel-rice', 'aji-rice', ...NOODLES];

const FOOD_GROUPS: Readonly<Record<string, Group>> = {
  dairy:  { words: ['乳製品', '牛乳', 'ミルク', '乳'], ids: DAIRY },
  egg:    { words: ['卵', 'たまご', '玉子', '鶏卵'], ids: EGG },
  wheat:  { words: ['小麦', '小麦粉', 'グルテン'], ids: WHEAT },
  soy:    { words: ['大豆', '大豆製品', '豆製品', '豆類', '豆'], ids: SOY },
  fish:   { words: ['魚', '魚類', '魚介', '魚介類', 'シーフード'], ids: FISH },
  salmon: { words: ['サーモン', 'しゃけ'], ids: ['salmon-rice'] },
  meat:   { words: ['肉', '肉類', 'お肉'], ids: MEAT },
  pork:   { words: ['豚肉', '豚', 'ポーク'], ids: PROCESSED },
  beef:   { words: ['牛肉', '牛', 'ビーフ'], ids: ['beef-rice', 'wiener-rice', 'gyoza-rice', ...NOODLES] },
  chicken: { words: ['鶏肉', '鶏', 'とり肉', 'チキン'], ids: ['chicken-rice-broccoli', 'wiener-rice', 'gyoza-rice', ...NOODLES] },
  citrus: { words: ['柑橘', '柑橘類', 'かんきつ', 'かんきつ類'], ids: ['grapefruit', 'mikan'] },
  fruit:  { words: ['果物', 'フルーツ', 'くだもの'], ids: ['grapefruit', 'mikan', 'apple', 'yogurt-banana'] },
  rice:   { words: ['米', 'お米', '白米', 'ご飯', 'ごはん'], ids: FOOD_CANDIDATES.filter((c) => c.name.includes('ごはん') || c.id === 'umeboshi-onigiri').map((c) => c.id) },
  noodle: { words: ['麺', '麺類', 'めん類', 'ラーメン'], ids: NOODLES },
  salty:  { words: ['塩分の多い食品', '塩分', '食塩', '塩', '塩辛いもの', 'しょっぱいもの'], ids: FOOD_CANDIDATES.filter((c) => nutritionOf(c).saltG >= HIGH_SALT_G).map((c) => c.id) },
  processed: { words: ['加工食品', '加工肉', 'インスタント食品'], ids: PROCESSED },
};

const EXERCISE_GROUPS: Readonly<Record<string, Group>> = {
  vigorous: { words: ['激しい運動', '強い運動', '高強度', '高強度の運動', 'きつい運動'], ids: EXERCISE_CANDIDATES.filter((c) => c.mets >= VIGOROUS_METS).map((c) => c.id) },
  strength: { words: ['筋トレ', '筋力トレーニング', '無酸素運動', 'レジスタンス運動', 'ウェイト', 'ウエイト'], ids: [...EXERCISE_CANDIDATES.filter((c) => c.category === 'strength').map((c) => c.id), 'circuit-vigorous'] },
  heavy:    { words: ['高重量', '重いもの', 'バーベル', 'ダンベル', 'マシン', '重量挙げ'], ids: ['weights-multi', 'weights-vigorous'] },
  cardio:   { words: ['有酸素運動', '有酸素'], ids: EXERCISE_CANDIDATES.filter((c) => c.category === 'cardio').map((c) => c.id) },
  running:  { words: ['走る運動', '走る', 'ランニング', 'マラソン', 'ジョギング'], ids: ['jogging', 'circuit-vigorous'] },
  jump:     { words: ['ジャンプ', '跳ぶ運動', '縄跳び', 'HIIT'], ids: ['circuit-vigorous', 'circuit-moderate'] },
  squat:    { words: ['スクワット', 'ランジ', 'しゃがむ運動'], ids: ['squat', 'calisthenics-moderate', 'circuit-moderate', 'circuit-vigorous', 'weights-multi', 'weights-vigorous'] },
  pushup:   { words: ['腕立て', '腕立て伏せ', 'プッシュアップ'], ids: ['calisthenics-moderate', 'circuit-moderate', 'circuit-vigorous'] },
  abs:      { words: ['腹筋', 'クランチ', '腹筋運動'], ids: ['calisthenics-light', 'circuit-moderate', 'circuit-vigorous', 'pilates'] },
  walking:  { words: ['ウォーキング', '歩行', '散歩', '歩く'], ids: ['walk-moderate', 'walk-brisk', 'walk-very-brisk'] },
  bike:     { words: ['自転車', 'バイク', 'サイクリング'], ids: ['bike-light', 'bike-moderate'] },
};

const GROUPS: Readonly<Record<ItemKind, Readonly<Record<string, Group>>>> = { food: FOOD_GROUPS, exercise: EXERCISE_GROUPS };

const ITEM_TERMS: Readonly<Record<ItemKind, ReadonlyArray<{ id: string; terms: string[] }>>> = {
  food: FOOD_CANDIDATES.map((c) => ({ id: c.id, terms: [c.name, ...c.tags].map(normalizeJaText) })),
  exercise: EXERCISE_CANDIDATES.map((c) => ({ id: c.id, terms: [normalizeJaText(c.name)] })),
};

/** A single kana letter would match almost everything; a single kanji (肉, 卵) is a real word. */
const isUsable = (w: string): boolean => w.length >= 2 || /\p{Script=Han}/u.test(w);

/** One entry may list several things: 「納豆、牛乳」. */
function splitTargets(target: string): string[] {
  return target.split(/[、,，/／\n]/u).map(normalizeJaText).filter(isUsable);
}

function groupsOf(word: string, kind: ItemKind): Group[] {
  return Object.values(GROUPS[kind]).filter((g) => g.words.some((w) => normalizeJaText(w) === word));
}

/**
 * Known words inside a longer entry (「牛乳と卵を使った料理」 → 牛乳, 卵).
 * A word that is only part of another hit is dropped: 「グレープフルーツジュース」
 * must not also match 「フルーツ」 and remove every fruit.
 */
function matchInside(word: string, kind: ItemKind): string[] {
  const hits: { term: string; ids: readonly string[] }[] = [];
  const known = [
    ...ITEM_TERMS[kind].flatMap(({ id, terms }) => terms.map((term) => ({ term, ids: [id] }))),
    ...Object.values(GROUPS[kind]).flatMap((g) => g.words.map((w) => ({ term: normalizeJaText(w), ids: g.ids }))),
  ];
  for (const k of known) if (isUsable(k.term) && word.includes(k.term)) hits.push(k);
  return hits.filter((h) => !hits.some((o) => o.term !== h.term && o.term.includes(h.term))).flatMap((h) => h.ids);
}

/** Catalogue ids the words of an instruction match (ticked ids not included). */
export function matchCatalogue(target: string, kind: ItemKind): string[] {
  const hits = new Set<string>();
  for (const word of splitTargets(target)) {
    const found = new Set<string>();
    for (const { id, terms } of ITEM_TERMS[kind]) if (terms.some((t) => t.includes(word))) found.add(id);
    for (const g of groupsOf(word, kind)) g.ids.forEach((id) => found.add(id));
    if (found.size === 0) matchInside(word, kind).forEach((id) => found.add(id));
    found.forEach((id) => hits.add(id));
  }
  return [...hits];
}

export function excludedIdsOf(ins: Pick<UserInstruction, 'target' | 'kind' | 'itemIds'>): Set<string> {
  return new Set([...matchCatalogue(ins.target, ins.kind), ...ins.itemIds]);
}

/** Instructions a free-text name (typed food / exercise) runs into. */
export function instructionsForText(name: string, kind: ItemKind, instructions: readonly UserInstruction[]): UserInstruction[] {
  const text = normalizeJaText(name);
  if (!text) return [];
  return instructions.filter((ins) => {
    if (ins.kind !== kind) return false;
    const picked = ITEM_TERMS[kind].find((c) => c.terms[0] === text);
    if (picked && excludedIdsOf(ins).has(picked.id)) return true;
    return splitTargets(ins.target).some((word) =>
      text.includes(word) || groupsOf(word, kind).some((g) => g.words.some((w) => {
        const n = normalizeJaText(w);
        return isUsable(n) && text.includes(n);
      })));
  });
}

export function instructionNotice(ins: UserInstruction): string {
  return `「${ins.target}」は避けるものとして登録されています（${INSTRUCTED_BY_LABEL[ins.by]}）。迷うときは医師・薬剤師に確認してください`;
}

/** The dietary restrictions offered in Settings, as catalogue exclusions. */
const RESTRICTION_IDS: Readonly<Record<string, readonly string[]>> = {
  'ベジタリアン':     [...MEAT, ...FISH],
  'ヴィーガン':       [...MEAT, ...FISH, ...DAIRY, ...EGG],
  'グルテンフリー':   [...WHEAT, 'wiener-rice', 'oatmeal-milk'],
  '乳製品除去':       DAIRY,
  // No catalogue item is made with nuts; packaged ones may be cross-contaminated.
  'ナッツアレルギー': [...BREAD, ...NOODLES],
  '低FODMAP':         [...WHEAT, ...DAIRY, ...SOY, 'apple', 'sweet-potato'],
  // Halal status of meat is unknown to the app, so all of it is left out.
  'ハラール':         MEAT,
};

export interface Exclusion {
  /** 「納豆」 / 「ベジタリアン」 */
  label: string;
  /** 「医師の指示」 / 「食事制限の設定」 */
  source: string;
  ids: ReadonlySet<string>;
}

export function buildExclusions(kind: ItemKind, instructions: readonly UserInstruction[], dietaryRestrictions: readonly string[]): Exclusion[] {
  const out: Exclusion[] = instructions.filter((i) => i.kind === kind)
    .map((i) => ({ label: i.target, source: INSTRUCTED_BY_LABEL[i.by], ids: excludedIdsOf(i) }));
  if (kind === 'food') {
    for (const r of dietaryRestrictions) {
      if (RESTRICTION_IDS[r]) out.push({ label: r, source: '食事制限の設定', ids: new Set(RESTRICTION_IDS[r]) });
    }
  }
  return out;
}
