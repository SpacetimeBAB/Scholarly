import ResearchersClient from '../../../features/researchers/ResearchersClient';

export const metadata = { title: 'Researchers · Scholarly' };

// ?person=A…&name=… opens one profile (from a project page); ?name=… alone fills in the name search.
export default async function Page({ searchParams }: { searchParams: Promise<{ person?: string; name?: string }> }) {
  const { person, name } = await searchParams;
  const linked = typeof name === 'string' && name ? { id: typeof person === 'string' && /^A\d{1,15}$/.test(person) ? person : null, name: name.slice(0, 100) } : undefined;
  return <ResearchersClient key={`${linked?.id}@${linked?.name}`} linked={linked} />;
}
