/**
 * Small lists that must follow the user to a new device: registered
 * instructions, workout menus, weekly goals.
 *
 * Local first. `add` / `remove` change localStorage at once and then sync;
 * sync() pushes what is unsent, then takes the server list as the truth.
 * Items that belong to another account on a shared device are dropped.
 */
import { getWriteContext } from './_write';
import { safeSetItem } from '@/lib/storage';

type Item<T> = T & { synced?: boolean };

interface Stored<T> {
  items: Item<T>[];
  /** Ids deleted here and not yet on the server. */
  deleted: string[];
  /** Account the synced items belong to. */
  owner: string | null;
}

export interface SyncedListOptions<T> {
  storageKey: string;
  table: 'user_instructions' | 'workout_menus' | 'workout_goals';
  toRow: (item: T) => Record<string, unknown>;
  fromRow: (row: Record<string, unknown>) => T;
}

/** Fired after a list changed (local edit or sync). */
export const LIST_EVENT = 'dt:list-changed';

export interface SyncedList<T> {
  list: () => T[];
  add: (item: T) => boolean;
  remove: (id: string) => void;
  /** True when local and server agree, or there is no account. */
  sync: () => Promise<boolean>;
  /** The account this device last synced with. */
  owner: () => string | null;
}

export function createSyncedList<T extends { id: string }>(opts: SyncedListOptions<T>): SyncedList<T> {
  const read = (): Stored<T> => {
    const empty: Stored<T> = { items: [], deleted: [], owner: null };
    if (typeof window === 'undefined') return empty;
    try {
      const v = JSON.parse(localStorage.getItem(opts.storageKey) ?? 'null') as Partial<Stored<T>> | null;
      return { items: v?.items ?? [], deleted: v?.deleted ?? [], owner: v?.owner ?? null };
    } catch {
      return empty;
    }
  };
  const save = (s: Stored<T>): boolean => {
    const ok = safeSetItem(opts.storageKey, JSON.stringify(s));
    try { window.dispatchEvent(new Event(LIST_EVENT)); } catch { /* tests */ }
    return ok;
  };
  const strip = ({ synced: _synced, ...item }: Item<T>): T => item as unknown as T;

  async function syncOnce(): Promise<boolean> {
    const ctx = await getWriteContext();
    if (!ctx) return true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- table is a runtime union; rows are typed by toRow / fromRow
    const table = () => ctx.supabase.from(opts.table) as any;
    const start = read();
    if (start.owner !== null && start.owner !== ctx.userId) save({ items: [], deleted: [], owner: null });
    const { items, deleted } = read();
    const unsent = items.filter((i) => !i.synced);
    if (unsent.length > 0) {
      const { error } = await table().upsert(unsent.map((i) => ({ ...opts.toRow(strip(i)), user_id: ctx.userId })), { onConflict: 'id' });
      if (error) { console.warn(`[data/${opts.table}] push failed:`, error.message); return false; }
    }
    if (deleted.length > 0) {
      const { error } = await table().delete().eq('user_id', ctx.userId).in('id', deleted);
      if (error) { console.warn(`[data/${opts.table}] delete failed:`, error.message); return false; }
    }
    const { data, error } = await table().select('*').eq('user_id', ctx.userId);
    if (error) { console.warn(`[data/${opts.table}] pull failed:`, error.message); return false; }
    // Re-read: the user may have edited the list while the requests ran.
    const now = read();
    const sent = new Set(unsent.map((i) => i.id));
    const lateDeletes = now.deleted.filter((id) => !deleted.includes(id));
    const server = (data as Record<string, unknown>[]).map((r) => ({ ...opts.fromRow(r), synced: true }))
      .filter((i) => !lateDeletes.includes(i.id));
    save({
      items: [...server, ...now.items.filter((i) => !i.synced && !sent.has(i.id))],
      deleted: lateDeletes,
      owner: ctx.userId,
    });
    return true;
  }

  let chain: Promise<boolean> = Promise.resolve(true);
  const sync = (): Promise<boolean> => {
    const run = () => syncOnce().catch(() => false);
    chain = chain.then(run, run);
    return chain;
  };

  return {
    list: () => read().items.map(strip),
    add(item) {
      const s = read();
      const ok = save({ ...s, items: [...s.items.filter((i) => i.id !== item.id), item] });
      void sync();
      return ok;
    },
    remove(id) {
      const s = read();
      save({ ...s, items: s.items.filter((i) => i.id !== id), deleted: [...s.deleted, id] });
      void sync();
    },
    sync,
    owner: () => read().owner,
  };
}
