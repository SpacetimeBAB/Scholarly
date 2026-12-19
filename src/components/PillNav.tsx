'use client';

// PillNav: the rounded top navigation from the sketches (public pages and the in-app Dashboard/Researchers/Papers).
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../lib/supabase/client';
import Decipher from './Decipher';
import styles from './PillNav.module.css';

type NavItem = { href: string; label: string; match: (path: string) => boolean };

const PUBLIC_ITEMS: NavItem[] = [
  { href: '/', label: 'Home', match: (p) => p === '/' },
  { href: '/about', label: 'About', match: (p) => p.startsWith('/about') },
  { href: '/dashboard', label: 'Research', match: () => false },
];

const APP_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', match: (p) => p === '/dashboard' },
  { href: '/dashboard/researchers', label: 'Researchers', match: (p) => p.startsWith('/dashboard/researchers') },
  { href: '/dashboard/papers', label: 'Papers', match: (p) => p.startsWith('/dashboard/papers') },
];

export default function PillNav() {
  const pathname = usePathname();
  const router = useRouter();
  const inApp = pathname.startsWith('/dashboard');
  const items = inApp ? APP_ITEMS : PUBLIC_ITEMS;
  const listRef = useRef<HTMLUListElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);
  const activeIndex = items.findIndex((item) => item.match(pathname));
  const target = hovered ?? activeIndex;

  // Slides the highlight pill under the hovered (or active) link.
  useLayoutEffect(() => {
    const el = listRef.current?.children[target] as HTMLElement | undefined;
    setPill(el ? { left: el.offsetLeft, width: el.offsetWidth } : null);
  }, [target, items]);

  async function signOut() {
    await getSupabaseClient().auth.signOut();
    router.replace('/');
  }

  return (
    <header className={styles.bar}>
      <Link href="/" className={styles.logo} aria-label="Scholarly home">
        <Image src="/images/scholarly_trans.png" alt="" width={46} height={40} priority />
      </Link>
      <nav className={styles.pill} aria-label="Main navigation">
        {pill && <span className={styles.highlight} style={{ left: pill.left, width: pill.width }} aria-hidden="true" />}
        <ul ref={listRef} className={styles.list} onMouseLeave={() => setHovered(null)}>
          {items.map((item, index) => (
            <li key={item.label}>
              <Link
                href={item.href}
                className={`${styles.link} ${item.match(pathname) ? styles.active : ''}`}
                aria-current={item.match(pathname) ? 'page' : undefined}
                onMouseEnter={() => setHovered(index)}
                onFocus={() => setHovered(index)}
                onBlur={() => setHovered(null)}
              >
                {/* Re-deciphers the label whenever the hovered item changes */}
                <Decipher key={hovered === index ? 'h' : 'n'} text={item.label} duration={hovered === index ? 350 : 1} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {inApp ? (
        <button type="button" className={styles.cta} onClick={() => void signOut()}>Sign out</button>
      ) : (
        <Link href="/login/email-password" className={styles.cta}>Log in</Link>
      )}
    </header>
  );
}
