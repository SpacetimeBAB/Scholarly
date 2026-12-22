'use client';

// DashboardClient: the Dashboard screen. One white panel: the Researching menu on top, then ask box + reads | nearby research.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useSync } from '../account/syncStore';
import { usePreferences } from '../../storage/usePreferences';
import Assistant from './Assistant';
import Nearby from './Nearby';
import Onboarding from './Onboarding';
import Reads from './Reads';
import ResearchingMenu from './ResearchingMenu';
import { useAccountOnboarding } from './useAccountOnboarding';
import styles from './Dashboard.module.css';

export default function DashboardClient() {
  const prefs = usePreferences();
  const [editing, setEditing] = useState(false);
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false); // false on the server and first paint, so saved data never mismatches
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;
  const { account, markAsked } = useAccountOnboarding();
  const hasAreas = prefs.interests.length > 0;
  const { researchReady } = useSync(); // waits for areas saved on the account before asking for them

  // Ask for areas by itself: once per account on its first login, or once per device when signed out.
  const due = hydrated && researchReady && account !== null && (account.userId ? !account.asked && !hasAreas : !prefs.onboarded);
  const [firstRun, setFirstRun] = useState(false); // stays on through the last screen, after the areas are saved
  if (due && !firstRun) setFirstRun(true);
  const showOnboarding = editing || firstRun;

  // Areas picked while signed out count as answered for the account too.
  useEffect(() => {
    if (hydrated && hasAreas && account?.userId && !account.asked) markAsked();
  }, [hydrated, hasAreas, account, markAsked]);

  const closeOnboarding = () => { setEditing(false); setFirstRun(false); };

  return (
    <main className={styles.page}>
      <ResearchingMenu prefs={prefs} onEdit={() => setEditing(true)} />
      <div className={`panel ${styles.panel}`}>
        <div className={styles.left}>
          <Assistant prefs={prefs} />
          <hr className="divider" />
          <Reads interest={active} />
        </div>
        <div className={styles.right}>
          <Nearby interest={active} location={prefs.location} />
        </div>
      </div>
      <Onboarding key={String(showOnboarding)} open={showOnboarding} editing={editing} prefs={prefs} onDone={markAsked} onClose={closeOnboarding} />
    </main>
  );
}
