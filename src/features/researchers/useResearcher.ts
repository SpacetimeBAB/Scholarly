'use client';

// useResearcher: fetches one researcher's record (university, papers, totals) for both profile screens.
import { useReply } from '../../lib/client/useReply';
import type { AuthorCard } from '../../lib/recommendations/authors';
import type { Publication } from './helpers';

export type Researcher = AuthorCard & { name: string; worksCount: number; recentPublications: Publication[]; topPublications: Publication[]; links: { openalex: string; orcid?: string } };

const whole = (reply: Researcher) => reply;

export const useResearcher = (id: string) =>
  useReply<Researcher>(`/api/researchers/${id}`, { fallback: 'Could not load this profile.', read: whole, remember: true });
