/**
 * Workout menus (a named set of exercises, logged in one tap) and the weekly
 * goal in workout days. Tables: migration 032.
 *
 * Goals are append-only: adherence needs the goal that was in force in each
 * past week, so a change adds a row and the newest one is current.
 */
import type { MusclePart, WorkoutEntry } from '@/lib/types';
import { todayJst, weekStartOf } from '@/lib/format-date';
import { createSyncedList } from './synced-list';

export interface MenuItem {
  name: string;
  category: WorkoutEntry['category'];
  musclePart?: MusclePart;
  sets?: number;
  reps?: number;
  /** kg */
  weight?: number;
}

export interface WorkoutMenu {
  id: string;
  name: string;
  items: MenuItem[];
  createdAt: string;
}

export interface WeeklyGoal {
  id: string;
  daysPerWeek: number;
  createdAt: string;
}

export const MENUS_KEY = 'diet-tracker-workout-menus-v1';
export const WEEKLY_GOAL_KEY = 'diet-tracker-weekly-goal-v1';

export const menuList = createSyncedList<WorkoutMenu>({
  storageKey: MENUS_KEY,
  table: 'workout_menus',
  toRow: (m) => ({ id: m.id, name: m.name, items: m.items, created_at: m.createdAt }),
  fromRow: (r) => ({ id: String(r.id), name: String(r.name), items: (r.items as MenuItem[] | null) ?? [], createdAt: String(r.created_at) }),
});

export const weeklyGoalList = createSyncedList<WeeklyGoal>({
  storageKey: WEEKLY_GOAL_KEY,
  table: 'workout_goals',
  toRow: (g) => ({ id: g.id, days_per_week: g.daysPerWeek, created_at: g.createdAt }),
  fromRow: (r) => ({ id: String(r.id), daysPerWeek: Number(r.days_per_week), createdAt: String(r.created_at) }),
});

/** Days per week, or null when never set. */
export function currentWeeklyGoal(goals: readonly WeeklyGoal[] = weeklyGoalList.list()): number | null {
  const latest = [...goals].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  return latest?.daysPerWeek ?? null;
}

export function setWeeklyGoal(daysPerWeek: number): void {
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) return;
  if (currentWeeklyGoal() === daysPerWeek) return;
  weeklyGoalList.add({ id: crypto.randomUUID(), daysPerWeek, createdAt: new Date().toISOString() });
}

/** Log entries for every exercise of a menu. */
export function menuEntries(menu: WorkoutMenu, date: string, at: string, newId: () => string = () => crypto.randomUUID()): WorkoutEntry[] {
  return menu.items.map((i) => ({ ...i, id: newId(), date, addedAt: at }));
}

/** Distinct workout days in the Monday–Sunday week containing `today` (JST). */
export function workoutDaysThisWeek(entries: readonly Pick<WorkoutEntry, 'date'>[], today: string = todayJst()): number {
  const start = weekStartOf(today);
  return new Set(entries.filter((e) => e.date >= start && e.date <= today).map((e) => e.date)).size;
}
