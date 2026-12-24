import PapersHome from '../../../features/papers/PapersHome';
import Reader from '../../../features/papers/Reader';
import { getProvider } from '../../../lib/ai/provider';

export const metadata = { title: 'Papers · Scholarly' };

// Papers: the shelves and search, or with ?id= the reader for one paper.
export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string | string[]; q?: string | string[]; view?: string | string[] }> }) {
  const { id, q, view } = await searchParams;
  const paperId = typeof id === 'string' && /^W\d{1,15}$/.test(id) ? id : null;
  const query = typeof q === 'string' ? q.trim().slice(0, 300) : '';
  if (paperId) return <Reader key={paperId} id={paperId} title={query} aiReady={getProvider() !== null} />;
  return <PapersHome key={query} query={query.length >= 2 ? query : ''} view={view === 'foundational' ? 'foundational' : 'recommended'} aiReady={getProvider() !== null} />;
}
