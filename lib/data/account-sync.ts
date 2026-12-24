/**
 * Pull what the recommender must know before it may show anything on a new
 * device: the registered instructions and the health profile.
 */
import { createClient, isSupabaseConfigured } from '@/lib/supabase';
import { healthProfileOwner, hydrateHealthProfile } from './health-profile';
import { instructionList } from './instructions';
import { menuList, weeklyGoalList } from './workout-plan';

/** 'ready' = safe to recommend; 'blocked' = the instructions could not be confirmed. */
export type AccountSyncStatus = 'pending' | 'ready' | 'blocked';

let running: Promise<boolean> | null = null;

/** Sync all account lists; true when instructions and profile are confirmed. */
export function syncAccount(): Promise<boolean> {
  running ??= (async () => {
    try {
      const [instructions, profile] = await Promise.all([instructionList.sync(), hydrateHealthProfile(), menuList.sync(), weeklyGoalList.sync()]);
      return instructions && profile;
    } finally {
      running = null;
    }
  })();
  return running;
}

/**
 * Fail closed: a signed-in device that has never read this account's
 * instructions and dietary restrictions must not recommend. A device that has
 * read them before may use its copy when the network is down.
 */
export async function confirmInstructions(): Promise<AccountSyncStatus> {
  await syncAccount();
  if (!isSupabaseConfigured()) return 'ready';
  const { data, error } = await createClient().auth.getSession();
  if (error) return 'blocked';
  const userId = data.session?.user.id;
  if (!userId) return 'ready'; // guest: this device is the only copy
  return instructionList.owner() === userId && healthProfileOwner() === userId ? 'ready' : 'blocked';
}
