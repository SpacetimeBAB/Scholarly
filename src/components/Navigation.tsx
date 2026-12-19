'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import styles from './Navigation.module.css';

export default function Navigation() {
  const pathname = usePathname();

  return (
    <nav className={styles.navi}>
      <div className={styles.naviLeft}>
        <Link href="/">
          <Image
            id="logo"
            src="/images/scholarly_trans.png"
            alt="Scholarly logo"
            width={115}
            height={100}
            priority
            className={styles.logo}
          />
        </Link>
        {pathname !== '/login' && (
          <Link href="/about" className={styles.about}>
            About Us
          </Link>
        )}
      </div>

      <div className={styles.naviRight}>
        {pathname !== '/login' ? (
          <Link href="/login/email-password" className={styles.loginBtn}>
            Login
          </Link>
        ) : (
          <>
            <p className={styles.welcome}>Jeremías Branger</p>
            <Image
              id="notif"
              src="/images/notif.png"
              alt="Notifications"
              width={40}
              height={40}
              className={styles.notifIcon}
            />
            <Image
              id="pfp"
              src="/images/pfp.jpg"
              alt="Profile picture"
              width={40}
              height={40}
              className={styles.pfpIcon}
            />
          </>
        )}
      </div>
    </nav>
  );
}
