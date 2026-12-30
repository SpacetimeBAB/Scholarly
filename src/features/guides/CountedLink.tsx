'use client';
// A link into Scholarly from a guide. When clicked it tells the server which guide and button, nothing else, so we can count them.
import Link from 'next/link';
import type { GuideClickTarget } from './guides';

export default function CountedLink({ guide, target, href, className, children }: {
  guide: string; target: GuideClickTarget; href: string; className?: string; children: React.ReactNode;
}) {
  // Sent as the page closes, so it never slows the click down or breaks the link if it fails
  const count = () => { try { navigator.sendBeacon('/api/guides/click', new Blob([JSON.stringify({ guide, target })], { type: 'application/json' })); } catch { /* counting is optional */ } };
  // A middle click opens the page in a new tab without a normal click, so it is counted separately
  return <Link href={href} className={className} onClick={count} onAuxClick={(e) => { if (e.button === 1) count(); }}>{children}</Link>;
}
