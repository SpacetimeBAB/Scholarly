'use client';

// PrintFooter: the "Made with Scholarly" line, its link and the page numbers on the printed profile.
import { useEffect, useSyncExternalStore } from 'react';
import styles from './Profile.module.css';

// Browsers print their own date, title and page number into any page margin that the page leaves unused,
// so every margin position is claimed here. Only the bottom right shows anything: "1 / 2".
const EMPTY_BOXES = ['top-left-corner', 'top-left', 'top-center', 'top-right', 'top-right-corner', 'right-top', 'right-middle',
  'right-bottom', 'bottom-right-corner', 'bottom-center', 'bottom-left', 'bottom-left-corner', 'left-bottom', 'left-middle', 'left-top']
  .map((box) => `@${box} { content: ""; }`).join(' ');
const pageRule = (font: string) => `@media print { @page { margin: 0.6in 0.75in; ${EMPTY_BOXES}
  @bottom-right { content: counter(page) " / " counter(pages); vertical-align: top; font: 9pt ${font}; color: #5c5c66; } } }`;

// Margin positions need Chrome or Edge (or another browser that supports them).
const hasMarginBoxes = () => 'CSSMarginRule' in window;
const never = () => () => {};

export default function PrintFooter() {
  const boxes = useSyncExternalStore(never, hasMarginBoxes, () => false);

  // Adds the page rule while a printable profile is on screen, and takes it away afterwards.
  useEffect(() => {
    if (!boxes) return;
    const serif = getComputedStyle(document.body).getPropertyValue('--font-serif').trim() || 'serif';
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(pageRule(serif));
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return () => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet); };
  }, [boxes]);

  // A real element, not a margin position, so the address can be clicked in the PDF. It repeats on every page.
  return (
    <p className={styles.printFoot} data-margin-boxes={boxes || undefined}>
      Made with Scholarly · <a href="https://bescholarly.org">bescholarly.org</a>
    </p>
  );
}
