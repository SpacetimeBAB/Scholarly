import Image from 'next/image';
import { publicPageMeta } from '../../../lib/seo/site';
import LegalLinks from '../../../features/legal/LegalLinks';
import styles from './about.module.css';

export const metadata = publicPageMeta({ title: 'About', description: 'Why Jeremías Branger, an aspiring physics researcher, started Scholarly: to connect curious high school students with the researchers around them.', path: '/about' });

// Founder story blocks. The text is placeholder until the founder writes it (owner's instruction).
const STORY = [
  { title: 'Local mailing', body: '[Placeholder: what the founder learned reaching out to researchers nearby, and why Scholarly has an email composer.]' },
  { title: 'Research and ISEF', body: '[Placeholder: the founder\'s research experience and science-fair journey, and why papers can be read inside Scholarly.]' },
  { title: 'Why Scholarly', body: '[Placeholder: the gap between curious students and the researchers around them.]' },
];

export default function AboutPage() {
  return (
    <main className={styles.page}>
      <section className={`panel ${styles.founder}`}>
        <p className={styles.role}>Founder</p>
        <Image className={styles.photo} src="/images/Jeremias-Branger.png" alt="Jeremías Branger" width={220} height={220} priority />
        <h1 className={styles.intro}>
          Hey, I&apos;m <span className={styles.blue}>Jeremías Branger</span>, an aspiring physics researcher, and here is why I began <span className={styles.blue}>Scholarly</span>.
        </h1>
      </section>
      <section className={`panel ${styles.story}`} aria-label="Founder story">
        {STORY.map((item, index) => (
          <div key={item.title}>
            {index > 0 && <hr className="divider" />}
            <article className={styles.item}>
              <h2>{item.title}</h2>
              <p>{item.body}</p>
            </article>
          </div>
        ))}
      </section>
      {/* Data credits (GeoNames' licence requires one) */}
      <p className={styles.credit}>
        Research data from <a href="https://openalex.org" target="_blank" rel="noopener noreferrer">OpenAlex</a>. City names outside the US from{' '}
        <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer">GeoNames</a>{' '}
        (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>).
      </p>
      {/* Privacy and Terms links */}
      <LegalLinks />
    </main>
  );
}
