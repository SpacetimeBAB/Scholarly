import ResearchersClient from '../../../features/researchers/ResearchersClient';

export const metadata = { title: 'Researchers', robots: { index: false, follow: false } }; // app screen: results depend on the visitor

type Query = { person?: string; name?: string; university?: string; lat?: string; lng?: string };

// From a project page: ?person=A…&name=… opens one profile, ?name=… fills in the name search,
// and ?university=…&lat=…&lng=… shows that university on the map.
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { person, name, university, lat, lng } = await searchParams;
  const linked = typeof name === 'string' && name ? { id: typeof person === 'string' && /^A\d{1,15}$/.test(person) ? person : null, name: name.slice(0, 100) } : undefined;
  const at = { lat: Number(lat), lng: Number(lng) };
  const place = typeof university === 'string' && university && lat && lng && Math.abs(at.lat) <= 90 && Math.abs(at.lng) <= 180 ? { name: university.slice(0, 150), ...at } : null;
  return <ResearchersClient key={`${linked?.id}@${linked?.name}@${place?.name}`} linked={linked} university={place} />;
}
