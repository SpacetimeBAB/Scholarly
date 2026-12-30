import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '../../../lib/supabase/server-client';
import LoginCard from '../../features/auth/LoginCard';
import LoginScreen from '../../features/auth/LoginScreen';
import { afterLogin } from '../../features/auth/next';
import { getAuthUser } from '../../lib/auth/get-user';

export const metadata = { title: 'Log in', robots: { index: false, follow: false } }; // sign-in screens are not search results

// Sign up / Log in. Anyone already signed in goes straight on.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string; error?: string; next?: string }> }) {
  const { mode, error, next } = await searchParams;
  if (await getAuthUser(await createSupabaseServerClient())) redirect(afterLogin(next));
  return (
    <LoginScreen>
      <LoginCard
        next={afterLogin(next)}
        initialMode={mode === 'login' || error ? 'login' : 'signup'}
        initialError={error ? 'That sign-in link didn’t work. It may have expired, so please try again.' : ''}
      />
    </LoginScreen>
  );
}
