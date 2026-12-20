'use client';

// DashboardClient: the Dashboard screen. One white panel: the Researching menu on top, then ask box + reads | nearby research.
import { useState, useSyncExternalStore } from 'react';
import { usePreferences } from '../../storage/usePreferences';
import Assistant from './Assistant';
import Nearby from './Nearby';
import Onboarding from './Onboarding';
import Reads from './Reads';
import ResearchingMenu from './ResearchingMenu';
import styles from './Dashboard.module.css';

export default function DashboardClient() {
  const prefs = usePreferences();
  const [editing, setEditing] = useState(false);
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false); // false on the server and first paint, so saved data never mismatches
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;
  // Ask for areas on the first visit (after hydration the saved flag is known), or when the student chooses "Edit areas".
  const showOnboarding = editing || (hydrated && !prefs.onboarded);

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
      <Onboarding key={String(showOnboarding)} open={showOnboarding} editing={editing} prefs={prefs} onClose={() => setEditing(false)} />
    </main>
  );
}
