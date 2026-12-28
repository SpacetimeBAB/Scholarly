// Fetches the records the email rules read. Every reply that can hold an address is fetched with no-store, so none is kept.
import { fetchOpenAlex } from '../openalex/client';
import { isRemoved } from '../removed';
import { NSF_URL } from '../projects/sources';
import { toAuthorCard, type AuthorRecord } from '../recommendations/authors';
import { getInstitutionIndex } from '../recommendations/institution-index';
import { emailFromNsf, emailFromPapers, universityDomain, type AuthorshipWork, type FoundEmail, type NsfAward } from './email';

const NSF_TIMEOUT = 8000;

export async function findEmail(id: string): Promise<FoundEmail | null> {
  if (isRemoved(id)) return null; // asked not to be shown: no address either
  const author = await (await fetchOpenAlex('work-detail', `authors/${id}`, {}, { cache: 'no-store' })).json() as AuthorRecord & { id?: string; display_name?: string };
  if (isRemoved(author.id)) return null; // OpenAlex can answer an old id with the merged record
  const name = author.display_name?.trim();
  const institution = toAuthorCard(author, await getInstitutionIndex()).institution;
  if (!name || !institution || !/^I\d+$/.test(institution.id)) return null;
  const home = await (await fetchOpenAlex('work-detail', `institutions/${institution.id}`, { select: 'homepage_url' }, { next: { revalidate: 604800 } })).json() as { homepage_url?: string };
  const domain = universityDomain(home.homepage_url);
  if (!domain) return null;

  // Their own papers first: tied to this exact author record
  const works = await (await fetchOpenAlex('works', 'works', { filter: `author.id:${id}`, 'per-page': '50', sort: 'publication_date:desc', select: 'publication_year,authorships' }, { cache: 'no-store' })).json() as { results?: AuthorshipWork[] };
  const printed = emailFromPapers(works.results ?? [], id, name, domain);
  if (printed) return printed;

  // Then NSF grants; if NSF can't be reached, the box is simply left empty
  const parts = name.split(/\s+/);
  const query = new URLSearchParams({ pdPIName: `"${parts[0]} ${parts.at(-1)}"`, rpp: '25', printFields: 'piFirstName,piLastName,piEmail,coPDPI,startDate' });
  try {
    const response = await fetch(`${NSF_URL}.json?${query}`, { cache: 'no-store', signal: AbortSignal.timeout(NSF_TIMEOUT) });
    if (!response.ok) return null;
    const reply = await response.json() as { response?: { award?: NsfAward[] } };
    return emailFromNsf(reply.response?.award ?? [], name, domain);
  } catch {
    return null;
  }
}
