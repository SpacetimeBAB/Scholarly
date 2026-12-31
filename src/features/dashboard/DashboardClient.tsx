'use client';

// DashboardClient: the Dashboard screen. One white panel: the Researching menu on top, then question search + reads | nearby research.
import { useState } from 'react';
import { usePreferences } from '../../storage/usePreferences';
import EmailsButton from '../emails/EmailsButton';
import Ask from './Ask';
import Nearby from './Nearby';
import Onboarding from './Onboarding';
import Reads from './Reads';
import ResearchingMenu from './ResearchingMenu';
import styles from './Dashboard.module.css';

export default function DashboardClient() {
  const prefs = usePreferences();
  const [editing, setEditing] = useState(false);
  const active = prefs.interests.find((i) => i.id === prefs.activeId) ?? null;

  return (
    <main className={styles.page}>
      <ResearchingMenu prefs={prefs} onEdit={() => setEditing(true)}>
        <EmailsButton />
      </ResearchingMenu>
      <div className={`panel ${styles.panel}`}>
        <div className={styles.left}>
          <Ask prefs={prefs} />
          <hr className="divider" />
          <Reads interest={active} />
        </div>
        <div className={styles.right}>
          <Nearby interest={active} location={prefs.location} />
        </div>
      </div>
      {/* Changing areas later; the first pick is asked for by AreasGate */}
      <Onboarding key={String(editing)} open={editing} editing prefs={prefs} onDone={() => {}} onClose={() => setEditing(false)} />
    </main>
  );
}
