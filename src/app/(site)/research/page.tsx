import { redirect } from 'next/navigation';
import { getAuthUser } from '../../../lib/auth/get-user';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';

// "Research" in the public nav: signed-in visitors go straight to the dashboard, everyone else to sign up / log in.
export default async function ResearchEntry() {
  const user = await getAuthUser(await createSupabaseServerClient());
  redirect(user ? '/dashboard' : '/login');
}
