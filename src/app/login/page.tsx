import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '../../../lib/supabase/server-client';
import LoginCard from '../../features/auth/LoginCard';
import LoginScreen from '../../features/auth/LoginScreen';
import { getAuthUser } from '../../lib/auth/get-user';

// Sign up / Log in. Anyone already signed in goes straight to the dashboard.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string; error?: string }> }) {
  if (await getAuthUser(await createSupabaseServerClient())) redirect('/dashboard');
  const { mode, error } = await searchParams;
  return (
    <LoginScreen>
      <LoginCard
        initialMode={mode === 'login' || error ? 'login' : 'signup'}
        initialError={error ? 'That sign-in link didn’t work. It may have expired, so please try again.' : ''}
      />
    </LoginScreen>
  );
}
