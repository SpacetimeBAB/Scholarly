import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import LoginScreen from '../../../features/auth/LoginScreen';
import NewPasswordCard from '../../../features/auth/NewPasswordCard';
import { cameFromRecentEmailLink } from '../../../features/auth/recovery';

export const metadata = { title: 'Choose a new password', robots: { index: false, follow: false } };

// Only opens shortly after following an emailed link (which signs the student in).
export default async function NewPasswordPage() {
  const { data } = await (await createSupabaseServerClient()).auth.getClaims();
  if (!cameFromRecentEmailLink(data?.claims.amr)) redirect('/login?error=reset');
  return <LoginScreen><NewPasswordCard /></LoginScreen>;
}
