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
      {/* Ties the story to the five figures: one question, followed all the way */}
      <p className={styles.bridge}>Say you are curious about gravitational waves. Here is where that question can take you.</p>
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
