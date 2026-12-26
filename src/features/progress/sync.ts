// Copies progress between this browser and the student's account (table `progress_events`).
// If the table can't be reached, progress simply stays on this device and is sent another time.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../../lib/supabase/database.types';
import { entryKey, isEntry, type Entry, type Progress } from '../../storage/progress';

// Added after the table was created (migration 202612220004)
const NEWER_FIELDS = ['earth', 'energy', 'agriculture', 'linguistics'];

type Store = {
  getOwner: () => string | null | undefined;
  getProgress: () => Progress;
  keepEntries: (entries: Entry[]) => void;
};

export function createSync(supabase: SupabaseClient<Database>, store: Store) {
  let loaded: string | null = null; // the account whose saved progress has been fetched
  let saved = new Set<string>(); // what that account already has
  let loading: string | null = null; // the account being fetched right now

  // Sends actions the account doesn't have yet.
  async function push() {
    const owner = store.getOwner();
    if (!owner) return;
    if (owner !== loaded) return pull(); // the earlier fetch failed (offline, say): try again
    const fresh = store.getProgress().entries.filter((entry) => !saved.has(entryKey(entry)));
    if (!fresh.length) return;
    fresh.forEach((entry) => saved.add(entryKey(entry)));
    // The newer fields go separately: a database that doesn't accept them yet must not hold back the rest.
    for (const group of [fresh.filter((e) => !NEWER_FIELDS.includes(e.field)), fresh.filter((e) => NEWER_FIELDS.includes(e.field))]) {
      if (!group.length) continue;
      const rows = group.map(({ event, item, field, at }) => ({ user_id: owner, event, item, field, created_at: at }));
      const { error } = await supabase.from('progress_events').upsert(rows, { onConflict: 'user_id,event,item', ignoreDuplicates: true });
      if (error) group.forEach((entry) => saved.delete(entryKey(entry))); // try again with the next action
    }
  }

  // Brings in what was done on other devices, then sends what was only done here.
  async function pull(): Promise<void> {
    const owner = store.getOwner();
    if (!owner || owner === loading) return;
    loading = owner;
    const { data, error } = await supabase.from('progress_events').select('event,item,field,created_at').eq('user_id', owner).limit(200);
    if (loading === owner) loading = null;
    if (error || store.getOwner() !== owner) return;
    const entries = data.map((row) => ({ event: row.event, item: row.item, field: row.field, at: row.created_at })).filter(isEntry);
    saved = new Set(entries.map(entryKey));
    loaded = owner;
    store.keepEntries(entries);
    await push();
  }

  return { pull, push };
}
