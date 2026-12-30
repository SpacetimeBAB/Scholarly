// The small "Guides · Privacy · Terms" links shown on Home, About and the legal pages.
import Link from 'next/link';
import styles from './Legal.module.css';

export default function LegalLinks() {
  return (
    <nav className={styles.links} aria-label="Legal">
      <Link href="/guides">Guides</Link>
      <span aria-hidden="true">·</span>
      <Link href="/privacy">Privacy</Link>
      <span aria-hidden="true">·</span>
      <Link href="/terms">Terms</Link>
    </nav>
  );
}
