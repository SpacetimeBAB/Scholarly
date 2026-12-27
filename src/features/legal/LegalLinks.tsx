// The small "Privacy · Terms" links shown on Home, About and the legal pages.
import Link from 'next/link';
import styles from './Legal.module.css';

export default function LegalLinks({ corner = false }: { corner?: boolean }) {
  return (
    <nav className={`${styles.links} ${corner ? styles.corner : ''}`} aria-label="Legal">
      <Link href="/privacy">Privacy</Link>
      <span aria-hidden="true">·</span>
      <Link href="/terms">Terms</Link>
    </nav>
  );
}
