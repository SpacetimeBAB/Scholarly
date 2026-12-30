// Everything below the first screen of Home: the story, the five features in order, and the way in.
import Link from 'next/link';
import LegalLinks from '../../legal/LegalLinks';
import Decipher from './Decipher';
import EmailDemo from './EmailDemo';
import MapDemo from './MapDemo';
import NearbyDemo from './NearbyDemo';
import ProfileDemo from './ProfileDemo';
import ReaderDemo from './ReaderDemo';
import styles from './Story.module.css';

export default function HomeStory() {
  return (
    <div className={styles.root}>
      <Decipher />
      {/* The question the five figures answer, set like the story's title */}
      <section aria-labelledby="question-title">
        <h2 id="question-title" className={`${styles.storyTitle} ${styles.question}`}>So how does Scholarly turn a student into a scholar?</h2>
      </section>
      <NearbyDemo number={1} />
      <MapDemo number={2} />
      <ReaderDemo number={3} />
      <EmailDemo number={4} />
      <ProfileDemo number={5} />
      <section className={styles.end} aria-labelledby="end-title">
        <h2 id="end-title" className={styles.storyTitle}>Where students become scholars</h2>
        <p className={styles.note}>No account needed to start. Only a rough area of your location is ever kept.</p>
        <Link href="/research" className={styles.cta}>Explore research <span aria-hidden="true">→</span></Link>
        <LegalLinks />
      </section>
    </div>
  );
}
