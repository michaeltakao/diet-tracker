import { describe, expect, it } from 'vitest';
import { EXERCISE_CANDIDATES, FOOD_CANDIDATES, nutritionOf } from '@/lib/candidates';
import {
  EXERCISE_PRESETS, FOOD_PRESETS, HIGH_SALT_G, buildExclusions, instructionsForText, matchCatalogue, type UserInstruction,
} from '@/lib/constraints';

const ins = (target: string, kind: 'food' | 'exercise' = 'food', itemIds: string[] = []): UserInstruction =>
  ({ id: target, kind, target, by: 'doctor', itemIds, createdAt: '2026-12-24T00:00:00Z' });

describe('matchCatalogue', () => {
  it.each([...FOOD_PRESETS])('food preset %s matches at least one item', (p) => {
    expect(matchCatalogue(p, 'food').length).toBeGreaterThan(0);
  });
  it.each([...EXERCISE_PRESETS])('exercise preset %s matches at least one item', (p) => {
    expect(matchCatalogue(p, 'exercise').length).toBeGreaterThan(0);
  });
  it('finds an item by its own full name', () => {
    for (const c of FOOD_CANDIDATES) expect(matchCatalogue(c.name, 'food')).toContain(c.id);
    for (const c of EXERCISE_CANDIDATES) expect(matchCatalogue(c.name, 'exercise')).toContain(c.id);
  });
  it.each([
    ['なっとう', ['natto-rice']],
    ['ナットウ', ['natto-rice']],
    ['納豆', ['natto-rice']],
    ['グレープフルーツジュース', ['grapefruit']],
    ['ｸﾞﾚｰﾌﾟﾌﾙｰﾂ', ['grapefruit']],
    ['サーモン', ['salmon-rice']],
    ['納豆、りんご', ['natto-rice', 'apple']],
  ])('%s → %j', (word, ids) => {
    expect(matchCatalogue(word, 'food').sort()).toEqual([...ids].sort());
  });
  it('allergen words also remove processed foods that commonly contain them', () => {
    expect(matchCatalogue('卵', 'food')).toEqual(expect.arrayContaining(['boiled-eggs', 'cup-noodle-shoyu', 'ham-toast']));
    expect(matchCatalogue('牛乳', 'food')).toEqual(expect.arrayContaining(['toast-milk', 'yogurt-banana', 'cheese']));
  });
  it('an entry that names two things excludes both', () => {
    const ids = matchCatalogue('牛乳と卵を使った料理', 'food');
    expect(ids).toEqual(expect.arrayContaining(['oatmeal-milk', 'boiled-eggs']));
  });
  it('avoiding milk does not remove beef', () => {
    expect(matchCatalogue('牛乳', 'food')).not.toContain('beef-rice');
  });
  it('「塩分の多い食品」 is exactly the items at or above the stated threshold', () => {
    expect(matchCatalogue('塩分の多い食品', 'food').sort())
      .toEqual(FOOD_CANDIDATES.filter((c) => nutritionOf(c).saltG >= HIGH_SALT_G).map((c) => c.id).sort());
  });
  it('an unknown word matches nothing, so the form asks the user to pick', () => {
    expect(matchCatalogue('カリウム', 'food')).toEqual([]);
    expect(matchCatalogue('あ', 'food')).toEqual([]);
    expect(matchCatalogue('', 'food')).toEqual([]);
  });
});

describe('instructionsForText (typed names)', () => {
  it('flags a typed food that contains the word or a member of its group', () => {
    expect(instructionsForText('ひきわり納豆巻き', 'food', [ins('納豆')])).toHaveLength(1);
    expect(instructionsForText('ホット牛乳', 'food', [ins('乳製品')])).toHaveLength(1);
    expect(instructionsForText('焼きそば', 'food', [ins('納豆')])).toHaveLength(0);
  });
  it('keeps food and exercise instructions apart', () => {
    expect(instructionsForText('バーベルスクワット', 'exercise', [ins('スクワット', 'exercise')])).toHaveLength(1);
    expect(instructionsForText('スクワット', 'food', [ins('スクワット', 'exercise')])).toHaveLength(0);
  });
});

describe('buildExclusions', () => {
  it('includes ticked items even when the word is unknown', () => {
    expect([...buildExclusions('food', [ins('カリウム', 'food', ['yogurt-banana'])], [])[0].ids]).toEqual(['yogurt-banana']);
  });
  it('vegetarian removes every meat and fish item', () => {
    const ids = buildExclusions('food', [], ['ベジタリアン'])[0].ids;
    for (const id of ['salmon-rice', 'chicken-rice-broccoli', 'ham-toast', 'mackerel-rice', 'aji-rice', 'beef-rice', 'wiener-rice', 'gyoza-rice', 'cup-noodle-shoyu', 'instant-ramen']) expect(ids.has(id)).toBe(true);
  });
  it('every restriction offered in Settings is known', () => {
    for (const r of ['ベジタリアン', 'ヴィーガン', 'グルテンフリー', '乳製品除去', 'ナッツアレルギー', '低FODMAP', 'ハラール']) {
      expect(buildExclusions('food', [], [r]), r).toHaveLength(1);
    }
  });
  it('names only real catalogue ids', () => {
    const known = new Set([...FOOD_CANDIDATES, ...EXERCISE_CANDIDATES].map((c) => c.id));
    const words = ['乳製品', '卵', '小麦', '大豆', '魚', 'サーモン', '肉', '豚肉', '牛肉', '鶏肉', '柑橘', '果物', '米', '麺', '塩分', '加工食品'];
    const moves = ['激しい運動', '筋トレ', '高重量', '有酸素運動', '走る', 'ジャンプ', 'スクワット', '腕立て', '腹筋', '散歩', '自転車'];
    for (const id of [...words.flatMap((w) => matchCatalogue(w, 'food')), ...moves.flatMap((w) => matchCatalogue(w, 'exercise'))]) expect(known.has(id), id).toBe(true);
  });
});
