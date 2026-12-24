// Full login page layout: the logo (back home) over the Earth scene, with a card in the middle.
import Link from 'next/link';
import type { ReactNode } from 'react';
import Earth from '../../ui/earth/Earth';
import MapArc from '../../ui/MapArc';
import styles from './Auth.module.css';

export default function LoginScreen({ children }: { children: ReactNode }) {
  return (
    <main>
      <Link href="/" className={styles.logo} aria-label="Scholarly home">
        <MapArc />
      </Link>
      <Earth>{children}</Earth>
    </main>
  );
}
