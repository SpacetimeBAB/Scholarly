// Deletes the signed-in account: on the server first, then this browser's copy of it.
import { getSupabaseClient } from '../../../lib/supabase/client';
import { forgetAccount } from '../../storage/forgetAccount';
import { forgetLinkEmail } from '../auth/emailLinks';

/** The server wants a fresh sign-in before it deletes. */
export class SignInAgain extends Error {}

export async function deleteAccount(account: string) {
  const response = await fetch('/api/account', { method: 'DELETE' });
  if (response.status === 403 && (await response.json().catch(() => null))?.reauth) throw new SignInAgain();
  if (!response.ok) throw new Error('The account could not be deleted.');
  await getSupabaseClient().auth.signOut({ scope: 'local' });
  try {
    forgetAccount(window.localStorage, account);
    forgetLinkEmail();
  } catch { /* storage blocked: there is nothing stored to remove */ }
}
