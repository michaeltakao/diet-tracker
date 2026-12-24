/**
 * Every table with rows owned by a user (FK to profiles; ON DELETE CASCADE except beta_feedback).
 * Deleting the account removes them through the cascade; "delete my records"
 * deletes ERASABLE_TABLES and keeps the account. A test compares both lists
 * with the real schema, so a new table cannot be forgotten.
 */
export const ERASABLE_TABLES = [
  'food_logs', 'workout_logs', 'weight_logs', 'water_logs', 'personal_records', 'badges', 'checkins',
  'training_programs', 'tdee_estimates', 'recommendation_feedback', 'weekly_reports', 'weekly_challenges',
  'favorite_foods', 'meal_templates', 'steps_logs', 'vital_logs', 'symptom_logs', 'sus_responses',
  'beta_feedback', 'user_ranks', 'user_quests', 'user_titles', 'user_challenges', 'exercise_ranks',
  'goal_history', 'client_sync_health', 'user_instructions', 'workout_menus', 'workout_goals', 'rec_events',
] as const;

/** Kept when only the records are deleted, and why. */
export const KEPT_TABLES: Readonly<Record<string, string>> = {
  ai_usage: 'deleting it would reset the daily AI limit; holds call counts only',
  push_subscriptions: 'a device setting, not a record; removed when notifications are turned off',
  push_send_log: 'prevents sending the same reminder twice a day',
  participant_codes: 'pseudonym; belongs to the account',
  researcher_access_log: 'audit trail of the researcher, not participant data',
};

/** Health and goal columns of profiles, back to their column defaults. */
export const PROFILE_RESET = {
  age: null, sex: null, height_cm: null, goal_weight_kg: null,
  health_conditions: [] as string[], dietary_restrictions: [] as string[], medications: [] as string[],
  goal_calories: 2000, goal_protein_g: 150, goal_fat_g: 60, goal_carbs_g: 200, goal_water_ml: 2000,
  fitness_goal: 'maintenance', activity_level: 'moderately_active',
};
