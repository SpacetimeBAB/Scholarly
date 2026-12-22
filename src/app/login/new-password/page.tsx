import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import LoginScreen from '../../../features/auth/LoginScreen';
import NewPasswordCard from '../../../features/auth/NewPasswordCard';
import { cameFromRecentEmailLink } from '../../../features/auth/recovery';

// Only opens shortly after following an emailed link (which signs the student in).
export default async function NewPasswordPage() {
  const { data } = await (await createSupabaseServerClient()).auth.getClaims();
  if (!cameFromRecentEmailLink(data?.claims.amr)) redirect('/login?error=reset');
  return <LoginScreen><NewPasswordCard /></LoginScreen>;
}
