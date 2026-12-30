// About: the founder's story. Opens on his photo, then tells why Scholarly exists as the visitor scrolls.
import Image from 'next/image';
import { publicPageMeta } from '../../../lib/seo/site';
import AboutMotion from '../../../features/about/AboutMotion';
import { COFFEE_URL } from '../../../features/about/config';
import ProfilePreview from '../../../features/about/ProfilePreview';
import styles from '../../../features/about/About.module.css';
import LegalLinks from '../../../features/legal/LegalLinks';
import { CONTACT } from '../../../features/legal/facts';
import MapArc from '../../../ui/MapArc';

export const metadata = publicPageMeta({ title: 'About', description: 'Why Jeremías Branger, an aspiring physics researcher, started Scholarly: to connect curious high school students with the researchers around them.', path: '/about' });

// The opening line, word by word so the words can arrive one after another
const HEY: Array<[string, boolean?]> = [['Hey,'], ['I’m'], ['Jeremías', true], ['Branger,', true], ['an'], ['aspiring'], ['physics'], ['researcher,'], ['and'], ['here'], ['is'], ['why'], ['I'], ['began'], ['Scholarly', true]];

// A sentence that lights up as it is read (AboutMotion.tsx)
const S = ({ children }: { children: React.ReactNode }) => <span data-lit>{children} </span>;

export default function AboutPage() {
  return (
    <main className={styles.root}>
      <AboutMotion />

      {/* The opening: fills the screen */}
      <section className={styles.open} aria-label="Founder">
        <div className={styles.openIn}>
          <p className={styles.role}>Founder</p>
          <Image className={styles.photo} src="/images/about/founder.jpg" alt="Jeremías Branger" width={1000} height={1000} sizes="(max-width: 640px) 62vw, 460px" priority />
          <h1 className={styles.hey}>
            {HEY.map(([word, accent], i) => <span key={i}><span className={styles.w} style={{ '--i': i } as React.CSSProperties}>{accent ? <b>{word}</b> : word}</span>{' '}</span>)}
          </h1>
        </div>
        <p className={styles.cue} aria-hidden="true">Scroll<i /></p>
      </section>

      {/* The cold emails */}
      <section className={styles.sec} aria-labelledby="about-emails">
        <h2 id="about-emails" className="sr-only">Cold-emailing professors</h2>
        <div className={styles.wrap}>
          <div className={styles.pair}>
            <p className={styles.story}>
              <S>Right before the summer of my sophomore year I found out about cold-emailing.</S>
              <S>Getting to work with professors on real research sounded like a dream.</S>
              <S>So I locked in and in the span of a month reached out to over 15 local professors.</S>
              <S>This process meant going through local university faculty pages and looking through the professors whose work interested me and searching Google Scholar for their papers that weren’t behind publisher paywalls &amp; only then writing cold emails, one professor at a time.</S>
            </p>
            <div className={styles.stat} data-reveal>
              <p className={styles.num} aria-hidden="true" data-count="15">15+</p>
              <span className="sr-only">Over 15</span>
              <p className={styles.numCap}>local professors emailed in one month</p>
            </div>
          </div>
        </div>
        <figure className={`${styles.wrap} ${styles.shot}`} data-reveal>
          {/* Tab-focusable so the sideways scroll on a phone works from the keyboard too */}
          <div className={styles.shotFrame} tabIndex={0} role="group" aria-label="Sent emails, scrolls sideways on small screens">
            <Image src="/images/about/sent-emails.jpg" alt="A list of my sent emails to professors, with their names blurred out. The subjects read “High School Student Inquiry: Volunteer Research Assistant Opportunities”." width={1595} height={841} sizes="(max-width: 1160px) 1100px, 1224px" unoptimized />
          </div>
          <figcaption className={styles.shotCap}><span>Real sent emails</span><span className={styles.swipe} aria-hidden="true">Swipe to read →</span></figcaption>
        </figure>
        <p className={styles.beat} data-lit>There had to be a better way.</p>
      </section>

      {/* The numbers game */}
      <section className={styles.sec} aria-labelledby="about-numbers">
        <h2 id="about-numbers" className="sr-only">The “numbers game”</h2>
        <div className={`${styles.wrap} ${styles.split} ${styles.flip}`}>
          {/* The same email, again and again, piling up */}
          <div className={styles.stack} data-draw aria-hidden="true">
            {[0, 1, 2].map((n) => (
              <div key={n} className={styles.sheet}><p>Dear Professor,</p><i /><i /><i /><i /><i /><i /><i /><i /></div>
            ))}
          </div>
          <p className={styles.story}>
            <S>However, no matter how hard I looked, I could only find websites that made you pay &amp; others that simply offered to send hundreds of generic AI emails to professors for me.</S>
            <S>They talked about a “<span className={styles.em}>numbers game</span>”.</S>
            <S>This is not what I wanted.</S>
          </p>
        </div>
      </section>

      {/* What I built */}
      <section className={styles.sec} aria-labelledby="about-built">
        <h2 id="about-built" className={styles.title} data-reveal>So what did I do?</h2>
        <div className={`${styles.wrap} ${styles.split}`}>
          <div>
            <p className={styles.story}><S>Using my knowledge from my All Star Code SI I decided to make the tool with the features I was actually looking for:</S></p>
            <ul className={styles.list} data-reveal>
              <li>Easy to find local research via public sources (OpenAlex, NSF and NIH grants)</li>
              <li>Professor profiles with where they’re located &amp; recent papers that open up via a reader if available</li>
              <li>Guided emails based on your own ideas, not mass templates</li>
              <li>Core features free, forever. No sign-in needed to explore</li>
              <li>Foundational papers to understand key information you’ll see again &amp; again</li>
            </ul>
          </div>
          <div className={styles.brand} data-draw aria-label="Scholarly">
            <MapArc size={64} />
            <span aria-hidden="true">Scholarly</span>
          </div>
        </div>
      </section>

      {/* Me, and the coffee */}
      <section className={styles.sec} aria-labelledby="about-me">
        <h2 id="about-me" className={styles.title} data-reveal>Want to know more about me?</h2>
        <div className={styles.wrap}>
          <ProfilePreview />
          {COFFEE_URL && (
            <div className={styles.coffee} data-reveal>
              <p>Help support the development &amp; maintenance of Scholarly</p>
              <a className={styles.coffeeBtn} href={COFFEE_URL} target="_blank" rel="noopener noreferrer">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9Z" /><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M8 3v2M11 3v2M14 3v2" /></svg>
                Buy me a coffee
              </a>
              <p className={styles.free}>Scholarly’s core features stay free either way.</p>
            </div>
          )}
        </div>
      </section>

      <footer className={styles.end}>
        <p className={styles.reach}>Suggestions, bugs, or anything else? Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a></p>
        {/* Data credits (GeoNames' licence requires one) */}
        <p>
          Research data from <a href="https://openalex.org" target="_blank" rel="noopener noreferrer">OpenAlex</a>. City names outside the US from{' '}
          <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer">GeoNames</a>{' '}
          (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>).
        </p>
        <LegalLinks />
      </footer>
    </main>
  );
}
