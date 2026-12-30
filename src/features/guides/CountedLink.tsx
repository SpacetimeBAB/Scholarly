'use client';
// A link into Scholarly from a guide. When clicked it tells the server which guide and button, nothing else, so we can count them.
import Link from 'next/link';
import type { GuideClickTarget } from './guides';

export default function CountedLink({ guide, target, href, className, children }: {
  guide: string; target: GuideClickTarget; href: string; className?: string; children: React.ReactNode;
}) {
  // Sent as the page closes, so it never slows the click down or breaks the link if it fails
  const count = () => { try { navigator.sendBeacon('/api/guides/click', new Blob([JSON.stringify({ guide, target })], { type: 'application/json' })); } catch { /* counting is optional */ } };
  return <Link href={href} className={className} onClick={count}>{children}</Link>;
}
