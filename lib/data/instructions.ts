/** Registered instructions ("avoid X, my doctor said so"). Table: migration 031. */
import type { InstructedBy, ItemKind, UserInstruction } from '@/lib/constraints';
import { createSyncedList } from './synced-list';

export const INSTRUCTIONS_KEY = 'diet-tracker-instructions-v1';

export const instructionList = createSyncedList<UserInstruction>({
  storageKey: INSTRUCTIONS_KEY,
  table: 'user_instructions',
  toRow: (i) => ({ id: i.id, kind: i.kind, target: i.target, instructed_by: i.by, item_ids: i.itemIds, created_at: i.createdAt }),
  fromRow: (r) => ({
    id: String(r.id), kind: r.kind as ItemKind, target: String(r.target), by: r.instructed_by as InstructedBy,
    itemIds: (r.item_ids as string[] | null) ?? [], createdAt: String(r.created_at),
  }),
});

export const getInstructions = (): UserInstruction[] => instructionList.list();
