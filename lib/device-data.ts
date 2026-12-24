/**
 * Erase the user's records on this device. Display settings (language, text
 * size, units) and the onboarding record stay.
 */
import { clearOutbox } from '@/lib/data/outbox';
import { LIST_EVENT } from '@/lib/data/synced-list';

export const RECORD_KEYS = [
  'diet-tracker-v1',
  'diet-tracker-health-profile',
  'diet-tracker-health-profile-owner',
  'diet-tracker-instructions-v1',
  'diet-tracker-workout-menus-v1',
  'diet-tracker-weekly-goal-v1',
  'diet-tracker-recommendations-v1',
  'diet-tracker-goal-snapshot',
  'diet-tracker-purpose-chosen',
  'diet-tracker:copied-yesterday-on',
  'diet-tracker:telemetry',
] as const;

export async function clearDeviceData(): Promise<void> {
  if (typeof window === 'undefined') return;
  await clearOutbox();
  for (const key of RECORD_KEYS) localStorage.removeItem(key);
  window.dispatchEvent(new Event(LIST_EVENT));
}
