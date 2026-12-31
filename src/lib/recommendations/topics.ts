// Turns a typed topic into OpenAlex topic ids (cached for a week).
import { unstable_cache } from 'next/cache';
import { fetchOpenAlex } from '../openalex/client';
import { openAlexId } from '../openalex/id';
import { MATCH_SCORE_CONFIG, normalizeTopic } from './matching';

export type ResolvedTopic = { id: string; name: string; relevanceScore: number };

let resolutionCalls = 0;
/** How many topics this server has looked up, for the local debug report. */
export const topicResolutionCalls = () => resolutionCalls;

export async function resolveTopics(topic: string): Promise<ResolvedTopic[]> {
  const normalized = normalizeTopic(topic);
  if (!normalized) return [];
  const cached = unstable_cache(async () => {
    resolutionCalls += 1;
    const payload = await fetchOpenAlex<{ results?: Array<{ id?: string; display_name?: string; relevance_score?: number }> }>('topics', 'topics', {
      search: normalized,
      'per-page': String(MATCH_SCORE_CONFIG.maxResolvedTopics),
      select: 'id,display_name,relevance_score',
    });
    const results = (payload.results ?? []).filter((item): item is { id: string; display_name: string; relevance_score: number } => (
      Boolean(item.id && item.display_name && Number.isFinite(item.relevance_score))
    ));
    const topScore = results[0]?.relevance_score ?? 0;
    return results
      .filter((item) => item.relevance_score >= topScore * MATCH_SCORE_CONFIG.topicResolutionMinRelevance)
      .slice(0, MATCH_SCORE_CONFIG.maxResolvedTopics)
      .map((item) => ({ id: openAlexId(item.id), name: item.display_name, relevanceScore: item.relevance_score }));
  }, ['openalex-topic-resolution', normalized], { revalidate: 604800 });
  return cached();
}
