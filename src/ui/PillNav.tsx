'use client';

// PillNav: the floating frosted pill from the sketches.
//  - variant "site" (Home / About / Research): always visible.
//  - variant "app" (Dashboard / Researchers / Papers): hidden until the logo is hovered, focused or tapped, then it opens with the words deciphering.
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../lib/supabase/client';
import Scramble from './Scramble';
import styles from './PillNav.module.css';

type Item = { href: string; label: string; active: (path: string) => boolean };

const SITE_ITEMS: Item[] = [
  { href: '/', label: 'Home', active: (p) => p === '/' },
  { href: '/about', label: 'About', active: (p) => p.startsWith('/about') },
  { href: '/research', label: 'Research', active: () => false },
];
const APP_ITEMS: Item[] = [
  { href: '/dashboard', label: 'Dashboard', active: (p) => p === '/dashboard' },
  { href: '/researchers', label: 'Researchers', active: (p) => p.startsWith('/researchers') },
  { href: '/papers', label: 'Papers', active: (p) => p.startsWith('/papers') },
];

export default function PillNav({ variant }: { variant: 'site' | 'app' }) {
  const pathname = usePathname();
  const router = useRouter();
  const items = variant === 'site' ? SITE_ITEMS : APP_ITEMS;
  const [open, setOpen] = useState(variant === 'site');
  const [plays, setPlays] = useState(0);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [mark, setMark] = useState<{ left: number; width: number } | null>(null);
  const [animate, setAnimate] = useState(false);

  // Tracks whether someone is signed in so the right-hand pill says "Log in" or "Sign out".
  useEffect(() => {
    const supabase = getSupabaseClient();
    void supabase.auth.getUser().then(({ data: { user } }) => setSignedIn(Boolean(user)));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(Boolean(session?.user)));
    return () => data.subscription.unsubscribe();
  }, []);

  // Measures the current link so the highlight can slide to it instead of jumping.
  const measure = useCallback(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const cell = current?.parentElement; // the <li> is the positioned parent of the link
    setMark(current && cell ? { left: cell.offsetLeft, width: cell.offsetWidth } : null);
  }, []);
  useLayoutEffect(() => { measure(); }, [measure, pathname, open]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    const frame = requestAnimationFrame(() => setAnimate(true)); // no slide on first paint
    return () => { window.removeEventListener('resize', measure); cancelAnimationFrame(frame); };
  }, [measure]);

  function show() {
    if (variant === 'app' && !open) { setOpen(true); setPlays((n) => n + 1); }
  }
  function hide() {
    if (variant === 'app') setOpen(false);
  }

  async function signOut() {
    await getSupabaseClient().auth.signOut();
    router.replace('/');
  }

  return (
    <header
      ref={root}
      className={styles.bar}
      onMouseLeave={hide}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) hide(); }}
    >
      {variant === 'app' ? (
        <button type="button" className={styles.logo} aria-label="Menu" aria-expanded={open} onMouseEnter={show} onFocus={show} onClick={() => (open ? hide() : show())}>
          <Image src="/images/scholarly_trans.png" alt="" width={56} height={48} priority />
        </button>
      ) : (
        <Link href="/" className={styles.logo} aria-label="Scholarly home">
          <Image src="/images/scholarly_trans.png" alt="" width={56} height={48} priority />
        </Link>
      )}
      <nav className={`${styles.pill} ${open ? styles.open : ''}`} aria-label="Main" aria-hidden={!open}>
        <ul ref={list}>
          {/* The sliding highlight: one element that moves between links */}
          <li className={`${styles.indicator} ${animate ? styles.slide : ''}`} aria-hidden="true" style={mark ? { transform: `translateX(${mark.left}px)`, width: mark.width, opacity: 1 } : undefined} />
          {items.map((item) => {
            const current = item.active(pathname);
            return (
              <li key={item.href}>
                <Link href={item.href} tabIndex={open ? 0 : -1} className={`${styles.link} ${current ? styles.current : ''}`} aria-current={current ? 'page' : undefined}>
                  <Scramble text={item.label} play={plays} />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {variant === 'app' && (
        signedIn
          ? <button type="button" className={styles.account} onClick={() => void signOut()}>Sign out</button>
          : <Link href="/login" className={styles.account}>Log in</Link>
      )}
    </header>
  );
}
