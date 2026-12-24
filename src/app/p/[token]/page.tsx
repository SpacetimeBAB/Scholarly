// The page a share link opens: one student's paper, read-only, hidden from search engines.
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import SharedPaper, { SHARED_METADATA } from '../../../features/profile/SharedPaper';

export const metadata = SHARED_METADATA;

export default async function SharedPaperPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let data: unknown = null;
  let failed = false; // a server problem, which is not the same as a link that was turned off
  if (/^[0-9a-f]{32}$/.test(token)) {
    const supabase = await createSupabaseServerClient();
    const result = await supabase.rpc('get_shared_profile', { p_token: token });
    failed = Boolean(result.error);
    if (!result.error) data = result.data;
  }
  return <SharedPaper data={data} failed={failed} />;
}
