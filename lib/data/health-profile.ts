/**
 * Health profile data access layer.
 * Stored in localStorage under HEALTH_PROFILE_KEY.
 * Dual-writes to Supabase profiles table when authenticated.
 */

import type { UserHealthProfile } from '@/lib/types';
import { getWriteContext, type WriteContext } from './_write';
import { safeSetItem } from '@/lib/storage';

const HEALTH_PROFILE_KEY = 'diet-tracker-health-profile';
const OWNER_KEY = 'diet-tracker-health-profile-owner';

export const DEFAULT_HEALTH_PROFILE: UserHealthProfile = {
  age:                 null,
  sex:                 null,
  heightCm:            null,
  healthConditions:    [],
  dietaryRestrictions: [],
  medications:         [],
  fitnessGoal:         'maintenance',
  activityLevel:       'moderately_active',
};

export function getHealthProfile(): UserHealthProfile {
  if (typeof window === 'undefined') return { ...DEFAULT_HEALTH_PROFILE };
  try {
    const raw = localStorage.getItem(HEALTH_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_HEALTH_PROFILE };
    return { ...DEFAULT_HEALTH_PROFILE, ...JSON.parse(raw) } as UserHealthProfile;
  } catch {
    return { ...DEFAULT_HEALTH_PROFILE };
  }
}

/** The account whose server lists are merged into the local profile. */
export const healthProfileOwner = (): string | null =>
  typeof window === 'undefined' ? null : localStorage.getItem(OWNER_KEY);

export function updateHealthProfile(profile: UserHealthProfile): void {
  if (typeof window === 'undefined') return;
  safeSetItem(HEALTH_PROFILE_KEY, JSON.stringify(profile));

  // Dual-write to Supabase profiles table (fire-and-forget)
  void (async () => {
    const ctx = await getWriteContext();
    if (!ctx) return;
    // Not merged yet: writing now could blank the lists on the server.
    if (healthProfileOwner() === ctx.userId) await push(ctx, profile);
    else await merge(ctx, profile);
  })();
}

async function push(ctx: WriteContext, profile: UserHealthProfile): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (ctx.supabase.from('profiles') as any).update({
    age:                  profile.age,
    sex:                  profile.sex ?? null,
    height_cm:            profile.heightCm ?? null,
    health_conditions:    profile.healthConditions,
    dietary_restrictions: profile.dietaryRestrictions,
    medications:          profile.medications,
    fitness_goal:         profile.fitnessGoal,
    activity_level:       profile.activityLevel,
  }).eq('id', ctx.userId);
  if (error) console.warn('[health-profile] Supabase update failed:', error.message);
}

/**
 * First contact of this device with an account. Without a local profile the
 * server row is copied. With one, the lists are united, so a restriction set
 * on either side survives, and the result is written back.
 */
async function merge(ctx: WriteContext, local: UserHealthProfile | null): Promise<boolean> {
  const { data, error } = await ctx.supabase.from('profiles')
    .select('age, sex, height_cm, health_conditions, dietary_restrictions, medications, fitness_goal, activity_level')
    .eq('id', ctx.userId).maybeSingle();
  if (error || !data) { console.warn('[health-profile] load failed:', error?.message ?? 'no row'); return false; }
  const both = (a: string[] | undefined, b: string[] | null) => [...new Set([...(a ?? []), ...(b ?? [])])];
  const merged: UserHealthProfile = {
    ...(local ?? {
      age:           data.age,
      sex:           data.sex as UserHealthProfile['sex'],
      heightCm:      data.height_cm,
      fitnessGoal:   data.fitness_goal as UserHealthProfile['fitnessGoal'],
      activityLevel: data.activity_level as UserHealthProfile['activityLevel'],
    }),
    healthConditions:    both(local?.healthConditions, data.health_conditions),
    dietaryRestrictions: both(local?.dietaryRestrictions, data.dietary_restrictions),
    medications:         both(local?.medications, data.medications),
  };
  if (!safeSetItem(HEALTH_PROFILE_KEY, JSON.stringify(merged)) || !safeSetItem(OWNER_KEY, ctx.userId)) return false;
  if (local) await push(ctx, merged);
  return true;
}

/**
 * Bring the server's health profile to this device once per account. A
 * profile left by another account on a shared device is not carried over.
 * Returns false when the server could not be read.
 */
export async function hydrateHealthProfile(): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  const ctx = await getWriteContext();
  if (!ctx) return true;
  const owner = healthProfileOwner();
  if (owner === ctx.userId) return true;
  const hasLocal = owner === null && localStorage.getItem(HEALTH_PROFILE_KEY) !== null;
  return merge(ctx, hasLocal ? getHealthProfile() : null);
}

export function clearHealthProfile(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(HEALTH_PROFILE_KEY);
  localStorage.removeItem(OWNER_KEY);
}
