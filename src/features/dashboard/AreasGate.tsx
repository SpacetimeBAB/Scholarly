'use client';

// AreasGate: on every app page, a student with no research area is asked to pick one (nothing there works without it).
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePreferences } from '../../storage/usePreferences';
import { useSync } from '../account/syncStore';
import Onboarding from './Onboarding';
import { useAccountOnboarding } from './useAccountOnboarding';

export default function AreasGate() {
  const prefs = usePreferences();
  const pathname = usePathname();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false); // false on the server and first paint
  const { account, researchReady } = useSync(); // waits for areas saved on the account before asking for them
  const { account: record, markAsked } = useAccountOnboarding();
  const hasAreas = prefs.interests.length > 0;
  // Signing out empties the areas on screen just before the page leaves: that student isn't asked again here.
  const [wasSignedIn, setWasSignedIn] = useState(false);
  if (account && !wasSignedIn) setWasSignedIn(true);
  const leaving = !account && (wasSignedIn || pathname === '/profile'); // signed-out profile visitors go to log in instead

  const due = hydrated && researchReady && !hasAreas && !leaving;
  const [open, setOpen] = useState(false); // stays on through the profile invite, after the areas are saved
  if (due && !open) setOpen(true);

  // Keeps the account's "was asked" flag true once areas exist.
  useEffect(() => {
    if (hydrated && hasAreas && record?.userId && !record.asked) markAsked();
  }, [hydrated, hasAreas, record, markAsked]);

  if (!open) return null;
  return <Onboarding open editing={false} prefs={prefs} onDone={markAsked} onClose={() => setOpen(false)} />;
}
