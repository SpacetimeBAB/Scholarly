import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '../../../../lib/supabase/server-client';
import LoginScreen from '../../../features/auth/LoginScreen';
import NewPasswordCard from '../../../features/auth/NewPasswordCard';
import { getAuthUser } from '../../../lib/auth/get-user';

// Only reachable after opening a reset link (which signs the student in).
export default async function NewPasswordPage() {
  if (!(await getAuthUser(await createSupabaseServerClient()))) redirect('/login?error=reset');
  return <LoginScreen><NewPasswordCard /></LoginScreen>;
}
