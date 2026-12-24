// The page a personal link opens (/@name): the same read-only paper as a /p/ link, while sharing is on.
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { isHandle } from '../../features/profile/handle';
import { allowNameTry, fetchPaperByName } from '../../features/profile/handleLookup';
import SharedPaper, { SHARED_METADATA } from '../../features/profile/SharedPaper';

export const metadata = SHARED_METADATA;

export default async function PersonalLinkPage({ params }: { params: Promise<{ handle: string }> }) {
  const raw = (await params).handle.replace(/^%40/i, '@'); // "@" may arrive encoded
  const handle = raw.slice(1);
  // Only addresses that start with @ are names; anything else is an ordinary missing page.
  if (!raw.startsWith('@') || !isHandle(handle)) notFound();
  // Slows down anyone trying one name after another
  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!allowNameTry(ip)) return <SharedPaper data={null} failed={false} limited />;
  const { data, failed } = await fetchPaperByName(handle);
  return <SharedPaper data={data} failed={failed} />;
}
