// The page a personal link opens (/@name): the same read-only paper as a /p/ link, while sharing is on.
import { notFound } from 'next/navigation';
import { createSupabaseServerClient } from '../../../lib/supabase/server-client';
import { isHandle } from '../../features/profile/handle';
import SharedPaper, { SHARED_METADATA } from '../../features/profile/SharedPaper';

export const metadata = SHARED_METADATA;

export default async function PersonalLinkPage({ params }: { params: Promise<{ handle: string }> }) {
  const raw = (await params).handle.replace(/^%40/i, '@'); // "@" may arrive encoded
  const handle = raw.slice(1);
  // Only addresses that start with @ are names; anything else is an ordinary missing page.
  if (!raw.startsWith('@') || !isHandle(handle)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('get_shared_profile_by_handle', { p_handle: handle });
  return <SharedPaper data={error ? null : data} failed={Boolean(error)} />;
}
