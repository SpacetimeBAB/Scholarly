// Full login page layout: the logo (back home) over the Earth scene, with a card in the middle.
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import Earth from '../../ui/earth/Earth';
import styles from './Auth.module.css';

export default function LoginScreen({ children }: { children: ReactNode }) {
  return (
    <main>
      <Link href="/" className={styles.logo} aria-label="Scholarly home">
        <Image src="/images/scholarly_trans.png" alt="" width={56} height={48} priority />
      </Link>
      <Earth>{children}</Earth>
    </main>
  );
}
