'use client';

// PrintFooter: the "Scholarly · bescholarly.org" line and page numbers on the printed profile.
import { useEffect, useSyncExternalStore } from 'react';
import styles from './Profile.module.css';

export const FOOTER_TEXT = 'Scholarly · bescholarly.org';

// Footers on every page need "page margin boxes" (Chrome and Edge have them; some browsers don't).
const PAGE_RULE = `@media print { @page { margin: 0.6in 0.75in 0.7in;
  @bottom-left { content: "${FOOTER_TEXT}"; font: 8pt sans-serif; color: #777; }
  @bottom-right { content: counter(page) " / " counter(pages); font: 8pt sans-serif; color: #777; } } }`;

const hasMarginBoxes = () => 'CSSMarginRule' in window;
const never = () => () => {};

export default function PrintFooter() {
  const boxes = useSyncExternalStore(never, hasMarginBoxes, () => false);

  // Adds the page rule while a printable profile is on screen, and takes it away afterwards.
  useEffect(() => {
    if (!boxes) return;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(PAGE_RULE);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return () => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet); };
  }, [boxes]);

  // Browsers without them get the line once, at the end of the paper.
  return boxes
    ? <span hidden data-page-footer />
    : <p className={styles.printFoot}>{FOOTER_TEXT}</p>;
}
