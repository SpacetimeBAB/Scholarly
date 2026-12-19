'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Navigation from '@/components/Navigation';
import styles from './about.module.css';

export default function About() {
  const roleRef = useRef<HTMLHeadingElement>(null);
  const pfpRef = useRef<HTMLImageElement>(null);
  const aboutMeRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => {
      roleRef.current?.classList.add(styles.visible);
      pfpRef.current?.classList.add(styles.visible);
      aboutMeRef.current?.classList.add(styles.visible);
    });
  }, []);

  return (
    <>
      <Navigation />

      <section className={styles.presentation}>
        <h1 ref={roleRef} id="role" className={styles.role}>
          Founder
        </h1>
        <Image
          ref={pfpRef}
          id="profile-pic"
          src="/images/Jeremias-Branger.png"
          alt="Jeremías Branger"
          width={350}
          height={350}
          className={styles.profilePic}
        />
        <h1 ref={aboutMeRef} id="me" className={styles.me}>
          Hey, I&apos;m <span className={styles.name}>Jeremías Branger</span>, an aspiring physics researcher, and
          here is why I began this project.
        </h1>
      </section>
    </>
  );
}
