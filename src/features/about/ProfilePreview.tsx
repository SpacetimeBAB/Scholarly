// The founder's profile on the About page: his published paper once it is out with sharing on, a redacted paper until then.
import Link from 'next/link';
import PaperView from '../profile/PaperView';
import { FOUNDER_HANDLE } from './config';
import { founderPaper } from './founderPaper';
import styles from './About.module.css';

const CAPTION = 'Jeremías Branger’s Scholarly Profile';

export default async function ProfilePreview() {
  const paper = await founderPaper();
  if (paper) {
    return (
      <Link href={`/@${FOUNDER_HANDLE}`} className={`${styles.card} ${styles.cardLink}`} data-reveal aria-label={`${CAPTION}: open the full profile`}>
        <div className={styles.cardPaper} aria-hidden="true" inert><PaperView profile={paper.profile} figures={paper.figures} /></div>
        <span className={styles.cardCaption}>{CAPTION}<small>Open the full profile →</small></span>
      </Link>
    );
  }
  // Not published yet: the redacted look, and no link to a page that is not there
  return (
    <div className={styles.card} data-reveal>
      <div className={styles.cardPaper} aria-hidden="true">
        <div className={styles.redTitle} /><div className={styles.redTitle} data-short /><div className={styles.redBy} />
        <div className={styles.redCols}>
          {[0, 1].map((c) => <div key={c}>{Array.from({ length: 22 }, (_, r) => <i key={r} style={{ width: `${55 + ((r * 37 + c * 19) % 45)}%` }} />)}</div>)}
        </div>
      </div>
      <span className={styles.cardCaption}>{CAPTION}<small>Opening soon</small></span>
    </div>
  );
}
