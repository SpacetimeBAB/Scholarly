'use client';

// Hero: the whole homepage is one redacted scientific paper. Every grey bar is a real inline element that turns into a real word as the visitor uses Scholarly.
import Link from 'next/link';
import { useMemo } from 'react';
import { deciphered, founderUnlocked, topField } from '../../storage/progress';
import { usePreferences } from '../../storage/usePreferences';
import { useProgress } from '../../storage/useProgress';
import { buildPaper, HERO_BLOCK, HERO_COLUMN, type Block, type Token } from './layout';
import { vocabularyKey } from './vocabulary';
import styles from './Hero.module.css';

const EQUATIONS = [
  <>E<sub>X</sub> = ∫<sub>0</sub><sup>∞</sup> (c²uδ)/(x − o²) ( − ta²r<sub>1</sub> ) dx</>,
  <>∇ · B = 0 &nbsp; ∂<sub>t</sub>ψ = −(i/ħ) Ĥψ</>,
  <>Σ<sub>n</sub> a<sub>n</sub>x<sup>n</sup> = (1 − x)<sup>−1</sup></>,
];

// A redacted bar, or a real word once it has been deciphered
function Bar({ token }: { token: Token }) {
  return token.kind === 'word'
    ? <span className={styles.word}>{token.text}</span>
    : <span className={styles.bar} style={{ width: token.width }} />;
}
const Bars = ({ tokens }: { tokens: Token[] }) => <>{tokens.map((t) => <Bar key={t.id} token={t} />)}</>;

export default function Hero() {
  const progress = useProgress();
  const fraction = deciphered(progress);
  // Words come from the field used most; onboarding picks decide before there is any use, and settle ties.
  const { interests, activeId } = usePreferences();
  const picked = interests.find((i) => i.id === activeId);
  const field = topField(progress, picked ? vocabularyKey(picked.field, picked.subfield) : null);
  const columns = useMemo(() => buildPaper(field, fraction), [field, fraction]);

  // One paragraph, heading or equation of the paper
  const renderBlock = (block: Block) => {
    if (block.kind === 'equation') {
      return <p key={block.id} className={styles.equation} aria-hidden="true">{EQUATIONS[block.variant]}</p>;
    }
    if (block.kind === 'hero') {
      return (
        <div key={block.id}>
          {/* Moment 1: "Scholarly" and the tagline together, inline with redacted bars */}
          <div className={styles.paragraph}>
            <Bars tokens={block.before} />
            <h1 className={styles.title}>Scholarly</h1>
            <Bars tokens={block.afterTitle} />
            <p className={styles.tagline}>Where students become <span className={styles.accent}>scholars</span></p>
            <Bars tokens={block.afterTagline} />
          </div>
          {/* Moment 2: about two lines of redacted text, then the button on its own line with bars beside and below it */}
          <div className={styles.paragraph}>
            <Bars tokens={block.lead} />
            <span className={styles.newLine} aria-hidden="true" />
            <Link href="/research" className={styles.cta}>Explore research <span aria-hidden="true">→</span></Link>
            <Bars tokens={block.afterButton} />
            {founderUnlocked(progress) && (
              <span className={styles.founder} role="note">
                You&apos;ve learnt so much on this journey. Us at Scholarly couldn&apos;t be prouder to be a stepping stone to such a future scientist. <em>Jeremías Branger, founder</em>
              </span>
            )}
          </div>
        </div>
      );
    }
    return (
      <div key={block.id} className={`${styles.paragraph} ${block.kind === 'heading' ? styles.heading : ''} ${block.faint ? styles.faint : ''}`} aria-hidden="true">
        <Bars tokens={block.tokens} />
      </div>
    );
  };

  return (
    <main className={styles.page}>
      <div className={styles.paper}>
        {columns.map((column, c) => (
          <div key={column.id} className={`${styles.column} ${c === HERO_COLUMN ? styles.heroColumn : ''}`}>
            {c === HERO_COLUMN ? (
              <>
                {/* Redacted text above the headline: anchored to the headline so there is never a gap, cut off at the top of the screen */}
                <div className={styles.above}>{column.blocks.slice(0, HERO_BLOCK).map(renderBlock)}</div>
                {column.blocks.slice(HERO_BLOCK).map(renderBlock)}
              </>
            ) : column.blocks.map(renderBlock)}
          </div>
        ))}
      </div>
    </main>
  );
}
