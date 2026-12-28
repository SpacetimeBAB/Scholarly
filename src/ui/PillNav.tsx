'use client';

// PillNav: the floating frosted pills from the sketches.
//  - variant "site" (Home / About / Research): one pill, always visible.
//  - variant "menu": only the logo and its secondary pill (the Welcome screen).
//  - variant "app": the main pill (Dashboard / Researchers / Papers) is always visible; hovering, focusing or tapping the logo
//    slides a second pill (Home / About / Research, Research highlighted) out beside the logo, and its words decipher.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getSupabaseClient } from '../../lib/supabase/client';
import { signOutAndClear } from '../features/account/engine';
import { useSignedIn } from '../lib/auth/useSignedIn';
import MapArc from './MapArc';
import Scramble from './Scramble';
import styles from './PillNav.module.css';

type Item = { href: string; label: string };

const SITE_ITEMS: Item[] = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/research', label: 'Research' },
];
const APP_ITEMS: Item[] = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/researchers', label: 'Researchers' },
  { href: '/papers', label: 'Papers' },
];

const siteCurrent = (item: Item, path: string) => (item.href === '/' ? path === '/' : path.startsWith(item.href));
const appCurrent = (item: Item, path: string) => path.startsWith(item.href);

// Whether the page has been scrolled away from its top
const watchScroll = (changed: () => void) => {
  window.addEventListener('scroll', changed, { passive: true });
  return () => window.removeEventListener('scroll', changed);
};
const isScrolled = () => window.scrollY > 8;

// SlidingPill: one frosted pill of links with a single highlight that slides between them (no page reload).
function SlidingPill({ items, isCurrent, label, className, visible = true, plays }: {
  items: Item[]; isCurrent: (item: Item) => boolean; label: string; className: string; visible?: boolean; plays: number;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [mark, setMark] = useState<{ left: number; width: number } | null>(null);
  const [animate, setAnimate] = useState(false);
  const currentKey = items.filter(isCurrent).map((i) => i.href).join();

  // Measures the current link so the highlight can slide to it instead of jumping.
  const measure = useCallback(() => {
    const current = list.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const cell = current?.parentElement; // the <li> is the positioned parent of the link
    setMark(current && cell ? { left: cell.offsetLeft, width: cell.offsetWidth } : null);
  }, []);
  useLayoutEffect(() => { measure(); }, [measure, currentKey]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    const frame = requestAnimationFrame(() => setAnimate(true)); // no slide on first paint
    return () => { window.removeEventListener('resize', measure); cancelAnimationFrame(frame); };
  }, [measure]);

  return (
    <nav className={`${styles.pill} ${className} ${visible ? '' : styles.hiddenPill}`} aria-label={label} aria-hidden={!visible}>
      <ul ref={list}>
        {/* The sliding highlight: one element that moves between links */}
        <li className={`${styles.indicator} ${animate ? styles.slide : ''}`} aria-hidden="true" style={mark ? { transform: `translateX(${mark.left}px)`, width: mark.width, opacity: 1 } : undefined} />
        {items.map((item) => {
          const current = isCurrent(item);
          return (
            <li key={item.href}>
              <Link href={item.href} tabIndex={visible ? 0 : -1} className={`${styles.link} ${current ? styles.current : ''}`} aria-current={current ? 'page' : undefined}>
                <Scramble text={item.label} play={plays} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default function PillNav({ variant }: { variant: 'site' | 'app' | 'menu' }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false); // the secondary pill beside the logo (app variant only)
  const [plays, setPlays] = useState(0);
  const scrolled = useSyncExternalStore(watchScroll, isScrolled, () => false);
  const signedIn = useSignedIn(); // decides whether the right-hand pill says "Log in" or "Sign out"
  const [landedOn] = useState(pathname); // the page this pill first appeared on: it only drops in if that was Home

  function show() {
    if (variant !== 'site' && !open) { setOpen(true); setPlays((n) => n + 1); }
  }
  function hide() { setOpen(false); }

  async function signOut() {
    await signOutAndClear(() => getSupabaseClient().auth.signOut()); // saves the last words typed first
    router.replace('/');
  }

  return (
    <header
      className={styles.bar}
      onMouseLeave={hide}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) hide(); }}
    >
      {/* Keeps scrolled content from showing sharply behind the public pills */}
      {variant === 'site' && <div className={styles.backing} data-on={scrolled || undefined} aria-hidden="true" />}
      {variant !== 'site' ? (
        <button type="button" className={styles.logo} aria-label="Menu" aria-expanded={open} onMouseEnter={show} onFocus={show} onClick={() => (open ? hide() : show())}>
          <MapArc />
        </button>
      ) : (
        <Link href="/" className={styles.logo} aria-label="Scholarly home">
          <MapArc />
        </Link>
      )}
      {variant === 'site' ? (
        <SlidingPill items={SITE_ITEMS} isCurrent={(item) => siteCurrent(item, pathname)} label="Main" className={`${styles.center} ${landedOn === '/' ? styles.arrives : ''}`} plays={0} />
      ) : variant === 'menu' ? (
        <SlidingPill items={SITE_ITEMS} isCurrent={(item) => item.label === 'Research'} label="Site" className={`${styles.secondary} ${styles.alone}`} visible={open} plays={plays} />
      ) : (
        <>
          <SlidingPill items={APP_ITEMS} isCurrent={(item) => appCurrent(item, pathname)} label="App" className={`${styles.center} ${styles.appMain}`} plays={0} />
          {/* The secondary pill slides out beside the logo; everything inside the app counts as "Research" */}
          <SlidingPill items={SITE_ITEMS} isCurrent={(item) => item.label === 'Research'} label="Site" className={styles.secondary} visible={open} plays={plays} />
        </>
      )}
      {variant === 'app' && (
        <div className={styles.right}>
          {/* Opens the student's profile paper */}
          <Link href="/profile" className={styles.profile} aria-current={pathname === '/profile' ? 'page' : undefined}>Profile</Link>
          {signedIn
            ? <button type="button" className={styles.account} onClick={() => void signOut()}>Sign out</button>
            : <Link href="/login?mode=login" className={styles.account}>Log in</Link>}
        </div>
      )}
    </header>
  );
}
