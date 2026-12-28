'use client';

// useMember: whether whoever is here may send email: signed out, signed in but without the age and Terms steps, or a member.
import { useEffect, useState } from 'react';
import { getSupabaseClient } from '../../../lib/supabase/client';
import { signUpDone } from '../account/age';

export type Member = 'checking' | 'out' | 'unfinished' | 'member';

export function useMember(): Member {
  const [member, setMember] = useState<Member>('checking');
  useEffect(() => {
    try {
      const { data } = getSupabaseClient().auth.onAuthStateChange((_event, session) => setMember(!session ? 'out' : signUpDone(session.user) ? 'member' : 'unfinished'));
      return () => data.subscription.unsubscribe();
    } catch {
      const none = window.setTimeout(() => setMember('out')); // no Supabase set up: nobody can be signed in
      return () => window.clearTimeout(none);
    }
  }, []);
  return member;
}
