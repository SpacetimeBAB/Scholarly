'use client';

// DashboardShell: page frame for the app screens (pill nav on top, content below).
import PillNav from '@/components/PillNav';
import AreaSwitcher from './AreaSwitcher';
import styles from './dashboard-shell.module.css';

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${styles.shell} noise-background`}>
      <PillNav />
      <AreaSwitcher />
      <div className={styles.content}>{children}</div>
    </div>
  );
}
