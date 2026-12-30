// The founder's message, written out as real words inside one paragraph of the paper, set like the deciphered words around it.
import type { FounderPhase } from './useFounderReveal';
import styles from './Hero.module.css';

const MESSAGE = "You've learnt so much on this journey. Us at Scholarly couldn't be prouder to be a stepping stone to such a future scientist.";
const SIGNATURE = 'Jeremías Branger, founder';
const COFFEE = 'https://buymeacoffee.com/bescholarly';

export default function FounderMessage({ phase }: { phase: FounderPhase }) {
  const shown = phase === 'revealed';
  return (
    // Holds its place from the moment it unlocks, so the paper does not shift when the words arrive; hidden and unfocusable until revealed
    <div className={`${styles.paragraph} ${styles.message}`} data-state={shown ? 'shown' : 'hidden'} role="note" aria-hidden={shown ? undefined : true} inert={!shown}>
      {/* Screen readers get the sentence whole, not word by word */}
      <span className="sr-only">{MESSAGE} {SIGNATURE}</span>
      {MESSAGE.split(' ').map((word, i) => <span key={i} data-message-word className={styles.messageWord} style={{ transitionDelay: `${i * 16}ms` }} aria-hidden="true">{word}</span>)}
      <span className={styles.messageBreak} aria-hidden="true" />
      {SIGNATURE.split(' ').map((word, i) => <span key={`s${i}`} data-message-word className={`${styles.messageWord} ${styles.signature}`} style={{ transitionDelay: `${(MESSAGE.split(' ').length + i) * 16}ms` }} aria-hidden="true">{word}</span>)}
      {/* One quiet line under the message */}
      <span className={styles.messageBreak} aria-hidden="true" />
      <a className={styles.coffee} href={COFFEE} target="_blank" rel="noopener noreferrer" aria-label="Support Scholarly by buying me a coffee (opens in a new tab)">Support Scholarly by buying me a coffee</a>
    </div>
  );
}
