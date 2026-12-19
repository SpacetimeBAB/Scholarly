'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getSupabaseClient } from '../../../lib/supabase/client';
import styles from './dashboard-shell.module.css';

const links = [
  { href: '/dashboard', label: 'Home' },
  { href: '/dashboard/researchers', label: 'Find researchers' },
  { href: '/dashboard/papers', label: 'Search papers' },
];

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await getSupabaseClient().auth.signOut();
    router.replace('/');
  }

  return (
    <div className={`${styles.shell} noise-background`}>
      <aside className={styles.sidebar} aria-label="Dashboard navigation">
        <Link className={styles.brand} href="/dashboard">Scholarly</Link>
        <p className={styles.eyebrow}>Your research desk</p>
        <nav className={styles.nav}>
          {links.map((link) => {
            const active = link.href === '/dashboard' ? pathname === link.href : pathname.startsWith(link.href);
            return (
              <Link key={link.href} className={`${styles.navLink} ${active ? styles.active : ''}`} href={link.href} aria-current={active ? 'page' : undefined}>
                <span aria-hidden="true">{active ? '●' : '○'}</span>
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className={styles.sidebarFooter}>
          <Link className={styles.secondaryLink} href="/about">About Scholarly</Link>
          <button className={styles.signOut} type="button" onClick={() => void signOut()}>Sign out</button>
        </div>
      </aside>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
