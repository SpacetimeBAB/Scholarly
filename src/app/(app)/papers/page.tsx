import ComingSoon from '../../../features/papers/ComingSoon';
import NotBuilt from '../../../ui/NotBuilt';

export const metadata = { title: 'Papers · Scholarly' };

// Papers: not built yet. A link to one paper (?id=, or ?q= with its title) shows what is already known about it.
export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string | string[]; q?: string | string[] }> }) {
  const { id, q } = await searchParams;
  const paperId = typeof id === 'string' && /^W\d{1,15}$/.test(id) ? id : null;
  const title = typeof q === 'string' ? q.slice(0, 300) : '';
  if (!paperId && !title) return <NotBuilt title="Papers" screen="Screen 4" />;
  return <ComingSoon key={paperId ?? title} id={paperId} title={title} />;
}
