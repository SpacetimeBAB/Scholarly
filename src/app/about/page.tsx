'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import PillNav from '@/components/PillNav';
import styles from './about.module.css';

// Placeholder story blocks until the founder writes the real text.
const STORY = [
  { title: 'Local mailing (placeholder)', body: 'Story placeholder: what I learned reaching out to researchers near me, and why Scholarly has an email composer.' },
  { title: 'Research and ISEF (placeholder)', body: 'Story placeholder: my own research experience and science fair journey, and why papers are readable inside Scholarly.' },
  { title: 'Why Scholarly (placeholder)', body: 'Story placeholder: the gap between curious students and the researchers around them.' },
];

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
      <PillNav />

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
          here is why I began Scholarly.
        </h1>
      </section>

      {/* Founder story: scroll-down timeline of past experiences and why each feature exists (placeholder text) */}
      <section className={styles.story} aria-label="Founder story">
        {STORY.map((item) => (
          <article key={item.title} className={styles.storyItem}>
            <h2>{item.title}</h2>
            <p>{item.body}</p>
          </article>
        ))}
      </section>
    </>
  );
}
