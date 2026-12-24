/**
 * Pseudonymised research export: which columns may leave, and how a user id
 * becomes a participant code.
 *
 * Allow-list, not block-list: a column added later stays inside until it is
 * added here. Left out on purpose: user_id, row ids, text the participant
 * typed (food / exercise names, notes, messages), photo and barcode ids, and
 * everything about health conditions, medication and registered instructions.
 *
 * This is pseudonymisation, not anonymisation: participant_codes still links
 * a code to an account inside the database.
 */
const LOG_COMMON = ['logged_date', 'logged_at', 'build_sha', 'study_build'] as const;

export const EXPORT_COLUMNS = {
  food_logs: [...LOG_COMMON, 'meal_type', 'calories', 'protein_g', 'fat_g', 'carbs_g', 'sodium_mg', 'fiber_g', 'amount_g', 'servings', 'macros_entered', 'source'],
  weight_logs: [...LOG_COMMON, 'weight_kg'],
  workout_logs: [...LOG_COMMON, 'category', 'muscle_part', 'sets', 'reps', 'weight_kg', 'duration_min'],
  workout_goals: ['days_per_week', 'created_at'],
  // item_name comes from the fixed catalogue (lib/candidates.ts), not from the user.
  rec_events: ['logged_date', 'rec_version', 'slot', 'item_type', 'item_id', 'item_name', 'position', 'is_alternative', 'excluded_count', 'shown_at', 'adopted_at', 'rejected_at', 'executed_at', 'build_sha', 'study_build'],
  sus_responses: ['item_1', 'item_2', 'item_3', 'item_4', 'item_5', 'item_6', 'item_7', 'item_8', 'item_9', 'item_10', 'total_score', 'created_at'],
} as const;

export type ExportTable = keyof typeof EXPORT_COLUMNS;
export const EXPORT_TABLES = Object.keys(EXPORT_COLUMNS) as ExportTable[];

export const isExportTable = (t: string): t is ExportTable => Object.hasOwn(EXPORT_COLUMNS, t);

/** Rows with `participant` (code) first and only the allowed columns. */
export function pseudonymise(table: ExportTable, rows: readonly Record<string, unknown>[], codes: ReadonlyMap<string, string>): Record<string, unknown>[] {
  return rows.flatMap((row) => {
    const code = codes.get(String(row.user_id));
    if (!code) return []; // never export a row that cannot be pseudonymised
    return [{ participant: code, ...Object.fromEntries(EXPORT_COLUMNS[table].map((c) => [c, row[c] ?? null])) }];
  });
}

export function toCsv(rows: readonly Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((row) => headers.map((h) => escape(row[h])).join(','))].join('\n');
}
