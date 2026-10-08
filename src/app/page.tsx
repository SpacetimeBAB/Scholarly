'use client';

import { useEffect, useRef } from 'react';
import Navigation from '@/components/Navigation';
import styles from './page.module.css';

export default function Home() {
  const heroTitleRef = useRef<HTMLHeadingElement>(null);
  const heroSubRef = useRef<HTMLParagraphElement>(null);
  const scholarSpotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const heroObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add(styles.visible);
            heroObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25 }
    );

    const entranceElement = document.querySelector(`.${styles.entrance}`);
    if (entranceElement) {
      heroObserver.observe(entranceElement);
    }

    const spotObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add(styles.visible);
            spotObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25, rootMargin: '0px 0px -10% 0px' }
    );

    if (scholarSpotRef.current) {
      spotObserver.observe(scholarSpotRef.current);
    }

    return () => {
      heroObserver.disconnect();
      spotObserver.disconnect();
    };
  }, []);

  const fields = [
    { name: "Physics", ring: "outer", angle:0, icon: <svg xmlns="public/images/physics.svg" /> },
    { name: "Chemistry", ring: "outer", angle:60, icon: <svg xmlns="public/images/chemistry.svg" /> },
    { name: "Biology", ring: "outer", angle:120, icon: <svg xmlns="public/images/biology.svg" /> },
    { name: "Mathematics", ring: "inner", angle:180, icon: <svg xmlns="public/images/mathematics.svg" /> },
    { name: "Computer Science", ring: "outer", angle:240, icon: <svg xmlns="public/images/computer_science.svg" /> },
    { name: "Engineering", ring: "outer", angle:300, icon: <svg xmlns="public/images/engineering.svg" /> },
    { name: "Psychology", ring: "inner", angle:30, icon: <svg xmlns="public/images/psychology.svg" /> },
    { name: "Sociology", ring: "inner", angle:90, icon: <svg xmlns="public/images/sociology.svg" /> }
  ];

 


  return (
    <>
      <Navigation />
      <div className={styles.entrance}>
        <h1 ref={heroTitleRef} className={styles.heroTitle}>
          Scholarly
        </h1>
        <p ref={heroSubRef} className={styles.heroSub}>
          Where students become <strong>scholars</strong>.
        </p>
      </div>

      <div className={styles.spacer}></div>

      <div ref={scholarSpotRef} className={styles.scholarSpot}>
        <p className={styles.scholarPop}>Made for students, by students.</p>
      </div>

       {fields.map((field) => (
    <div key={field.name} className={styles.iconSlot} style={{
      transform: `translate(-50%, -50%) rotate(${field.angle}deg)`
    }}>
    <div className={`${styles.chip} ${styles[field.ring]}`} style={{ transform: `translateY(-${field.ring === "outer" ? 260 : 165}px)`}}>
      {field.icon}
    </div>
    </div>
  ))}
    </>
  );
}
