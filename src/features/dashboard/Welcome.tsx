'use client';

// Welcome: the full-screen Earth shown on app pages until a student has a research area.
// Signed-out students choose between "New here?" (pick fields) and "Already have an account?" (log in).
// Signed-in students with no areas go straight to the fields.
import { useEffect, useState } from 'react';
import type { Preferences } from '../../storage/preferences';
import Modal from '../../ui/Modal';
import PillNav from '../../ui/PillNav';
import Earth from '../../ui/earth/Earth';
import LoginCard from '../auth/LoginCard';
import Onboarding from './Onboarding';
import styles from './Welcome.module.css';

export type WelcomeView = 'choose' | 'new' | 'login';

const FLY_MS = 450; // the two cards' goodbye, before the chosen one becomes the next card

// autofocus keeps the dialog from landing on the logo, which would slide its menu open on arrival
const startHere = (node: HTMLElement | null) => node?.setAttribute('autofocus', '');

export default function Welcome({ view, onView, signedIn, prefs, onDone, onClose }: {
  view: WelcomeView; onView: (view: WelcomeView) => void; signedIn: boolean; prefs: Preferences; onDone: () => void; onClose: () => void;
}) {
  const [picked, setPicked] = useState<'new' | 'login' | null>(null); // the card that was just chosen
  const [invite, setInvite] = useState(false); // the "start your profile" step can be dismissed with Escape
  const shown: WelcomeView = signedIn ? 'new' : view;

  // Lets the cards fly before swapping in the next screen (at once with reduced motion).
  useEffect(() => {
    if (!picked) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => { onView(picked); setPicked(null); }, still ? 0 : FLY_MS);
    return () => window.clearTimeout(timer);
  }, [picked, onView]);

  const title = shown === 'choose' ? 'Step into research' : shown === 'login' ? 'Log in' : invite ? 'Start your profile' : 'Choose what you research';

  return (
    <Modal open scene title={title} onClose={invite ? onClose : undefined}>
      <PillNav variant="menu" />
      {/* The globe sits lower behind the choice, clear of the headline */}
      <Earth className={shown === 'choose' ? styles.low : ''}>
        {/* The two-card choice */}
        {shown === 'choose' && (
          <div className={styles.choose} data-picked={picked ?? undefined}>
            <h1 ref={startHere} tabIndex={-1} className={styles.headline}>Step into research</h1>
            <section className={`${styles.card} ${styles.new}`} aria-labelledby="welcome-new">
              <h2 id="welcome-new" className={styles.cardTitle}>New here?</h2>
              <p className={styles.caption}>Jump right in. No account needed.</p>
              <div className={styles.bars} aria-hidden="true"><i /><i /><i /><i /></div>
              <button type="button" className={styles.primary} disabled={picked !== null} onClick={() => setPicked('new')}>Get started</button>
            </section>
            <section className={`${styles.card} ${styles.old}`} aria-labelledby="welcome-old">
              <h2 id="welcome-old" className={styles.cardTitle}>Already have an account?</h2>
              <p className={styles.caption}>Pick up where you left off.</p>
              <div className={styles.bars} aria-hidden="true"><i /><i /><i /><i /></div>
              <button type="button" className={styles.outline} disabled={picked !== null} onClick={() => setPicked('login')}>Log in</button>
            </section>
          </div>
        )}
        {/* The chosen card. The fields stay mounted behind the login, so picks survive a look at it. */}
        <div className={styles.sheet} hidden={shown !== 'new'}>
          <Onboarding
            open editing={false} prefs={prefs} onDone={onDone} onClose={onClose}
            onInvite={() => setInvite(true)} onLogin={signedIn ? undefined : () => onView('login')}
          />
        </div>
        {shown === 'login' && (
          <div className={styles.login}>
            <LoginCard
              initialMode="login"
              footer={<button type="button" className={styles.quiet} onClick={() => onView('new')}>I’m new here</button>}
            />
          </div>
        )}
      </Earth>
    </Modal>
  );
}
