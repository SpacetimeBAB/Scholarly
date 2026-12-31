'use client';

// Hero: the whole homepage is one redacted scientific paper. Every grey bar is a real inline element that turns into a real word as the visitor uses Scholarly.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { deciphered, founderUnlocked, getOwner, subscribeProgress, topField } from '../../storage/progress';
import { usePreferences } from '../../storage/usePreferences';
import { useProgress } from '../../storage/useProgress';
import ScholarsWord, { INTRO_MS, useIntro } from '../../ui/ScholarsWord';
import { unlockLabel, unlockedBy } from './unlocks';
import { useNewWords } from './useNewWords';
import FounderMessage from './FounderMessage';
import { useFounderReveal } from './useFounderReveal';
import { useMessageColumn } from './useMessageColumn';
import { useFounderReplay } from './useFounderReplay';
import { wordCount, wordText } from './place';
import { useScreenHeight } from './useScreenHeight';
import { useWords } from './useWords';
import { useWordPopup } from './useWordPopup';
import { buildPaper, HERO_BLOCK, HERO_COLUMN, type Block, type Token } from './layout';
import { MAX_WORDS, vocabularyKey } from './vocabulary';
import styles from './Hero.module.css';

const EQUATIONS = [
  <>E<sub>X</sub> = ∫<sub>0</sub><sup>∞</sup> (c²uδ)/(x − o²) ( − ta²r<sub>1</sub> ) dx</>,
  <>∇ · B = 0 &nbsp; ∂<sub>t</sub>ψ = −(i/ħ) Ĥψ</>,
  <>Σ<sub>n</sub> a<sub>n</sub>x<sup>n</sup> = (1 − x)<sup>−1</sup></>,
];

export default function Hero() {
  useScreenHeight(); // first, so words are placed on the final height
  const progress = useProgress();
  const wait = useIntro('turn') ? INTRO_MS : 0; // new words and the founder's note let the tagline finish first
  // First visit: the paper reads itself in. The classes come off afterwards, well after the tagline has finished.
  const [reading, setReading] = useState(useIntro('sweep'));
  useEffect(() => {
    if (!reading) return;
    const done = window.setTimeout(() => setReading(false), 2500);
    return () => window.clearTimeout(done);
  }, [reading]);
  const fraction = deciphered(progress);
  // Words come from the field used most; onboarding picks decide before there is any use, and settle ties.
  const { interests, activeId, terms } = usePreferences();
  const picked = interests.find((i) => i.id === activeId);
  const field = topField(progress, picked ? vocabularyKey(picked.field, picked.subfield) : null);
  const columns = useMemo(() => buildPaper(), []);
  const { paper, popup, show, hide, onKeyDown } = useWordPopup();
  const page = useRef<HTMLElement>(null);
  const owner = useSyncExternalStore(subscribeProgress, getOwner, () => undefined);
  const replay = useFounderReplay();
  const unlocked = founderUnlocked(progress) || replay;
  // Once the founder's message is unlocked, the deciphered words gather into it and it is the only text left deciphered
  const messageColumn = useMessageColumn();
  const hasMessage = unlocked && owner !== undefined;
  const phase = useFounderReveal(page, owner, unlocked, wait, replay);
  const showWords = !(unlocked && phase !== 'idle');
  const words = useWords(paper, owner, field, showWords ? Math.min(MAX_WORDS, Math.max(wordCount(fraction) + terms.length, replay ? 30 : 0)) : 0, hasMessage ? `message-${messageColumn}` : '', styles.word, terms);
  const newFrom = useNewWords(replay ? 0 : words?.size ?? 0); // a preview replay saves nothing

  // A redacted bar, or a real word once it has been deciphered
  const renderToken = (token: Token) => {
    const rank = words?.get(token.id);
    if (rank === undefined) return <span key={token.id} data-bar={token.id} className={styles.bar} style={{ width: token.width }} aria-hidden="true" />;
    const text = wordText(field, rank, terms);
    const entry = rank < terms.length ? undefined : unlockedBy(progress, rank - terms.length);
    const why = rank < terms.length ? 'You had this explained in a paper' : entry ? unlockLabel(entry, interests) : '';
    const fresh = rank >= newFrom;
    return (
      <button
        key={token.id} type="button" data-word data-bar={token.id} data-width={token.width} data-bar-class={styles.bar} tabIndex={-1}
        className={`${styles.word} ${fresh ? styles.fresh : ''}`}
        // New words reveal one after another, all within about a second
        style={fresh ? { animationDelay: `${wait + Math.min(rank - newFrom, 12) * 60}ms` } : undefined}
        aria-label={`${text}. ${why}`}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(e.currentTarget, why); }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') hide(); }}
        onFocus={(e) => show(e.currentTarget, why)}
        onClick={(e) => show(e.currentTarget, why)}
        onBlur={hide}
      >
        {text}
      </button>
    );
  };
  const renderTokens = (tokens: Token[]) => tokens.map(renderToken);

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
            {renderTokens(block.before)}
            <h1 className={styles.title} data-hero>Scholarly</h1>
            {renderTokens(block.afterTitle)}
            <p className={styles.tagline} data-hero>Where students become <ScholarsWord intro="turn" className={styles.accent} /></p>
            {renderTokens(block.afterTagline)}
          </div>
          {/* Moment 2: about two lines of redacted text, then the button on its own line with bars beside and below it */}
          <div className={styles.paragraph}>
            {renderTokens(block.lead)}
            <span className={styles.newLine} aria-hidden="true" />
            <Link href="/research" className={styles.cta} data-hero>Explore research <span aria-hidden="true">→</span></Link>
            {renderTokens(block.afterButton)}
          </div>
        </div>
      );
    }
    return (
      <div key={block.id} className={`${styles.paragraph} ${block.kind === 'heading' ? styles.heading : ''} ${block.faint ? styles.faint : ''}`} >
        {renderTokens(block.tokens)}
      </div>
    );
  };

  return (
    <main className={`${styles.page} ${reading ? styles.reading : ''}`} ref={page} data-reading={reading || undefined}>
      <div className={styles.paper} ref={paper} onKeyDown={onKeyDown}>
        {columns.map((column, c) => (
          <div key={column.id} data-column data-clip className={`${styles.column} ${c === HERO_COLUMN ? styles.heroColumn : hasMessage && messageColumn === c ? styles.besideColumn : ''}`}>
            {c === HERO_COLUMN ? (
              <>
                {/* Redacted text above the headline: anchored to the headline so there is never a gap, cut off at the top of the screen */}
                {/* On a phone the founder's message is the last paragraph above the headline */}
                <div className={styles.above} data-clip>
                  {column.blocks.slice(0, hasMessage && messageColumn === c ? HERO_BLOCK - 1 : HERO_BLOCK).map(renderBlock)}
                  {hasMessage && messageColumn === c && <FounderMessage phase={phase} />}
                </div>
                {column.blocks.slice(HERO_BLOCK).map(renderBlock)}
              </>
            ) : hasMessage && messageColumn === c ? (
              <>
                {/* The founder's message starts level with the headline, in the column beside it */}
                <div className={styles.above} data-clip>{column.blocks.slice(0, HERO_BLOCK).map(renderBlock)}</div>
                <FounderMessage phase={phase} />
                <div className={styles.rest} data-clip>{column.blocks.slice(HERO_BLOCK + 1).map(renderBlock)}</div>
              </>
            ) : column.blocks.map(renderBlock)}
          </div>
        ))}
      </div>
      {/* What unlocked the word being pointed at */}
      {popup && <p className={styles.popup} style={{ left: popup.x, top: popup.y }} aria-hidden="true">{popup.text}</p>}
    </main>
  );
}
