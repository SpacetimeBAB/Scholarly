// Summaries shared by every student, one per paper. Only Scholarly's server can read or write the table,
// and it only saves what its own request to Claude returned.
import { createClient } from '@supabase/supabase-js';
import { AI_MODEL, type PaperSource } from './paperPrompt';

export type SavedSummary = { summary: string; source: PaperSource };

function store() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }).from('paper_summaries') : null;
}

export async function findSummary(id: string): Promise<SavedSummary | null> {
  const table = store();
  if (!table) return null;
  const { data, error } = await table.select('summary, source').eq('paper_id', id).maybeSingle();
  if (error) console.warn(`Saved summaries could not be read: ${error.message}`);
  return data ? data as SavedSummary : null;
}

export async function saveSummary(id: string, { summary, source }: SavedSummary) {
  const table = store();
  if (!table) return console.warn('Summary not saved: SUPABASE_SERVICE_ROLE_KEY is not set.');
  // A summary of the full text replaces one made from the abstract, never the other way round
  const { error } = await table.upsert({ paper_id: id, summary, source, model: AI_MODEL }, { onConflict: 'paper_id', ignoreDuplicates: source === 'abstract' });
  if (error) console.warn(`Summary not saved: ${error.message}`);
}
