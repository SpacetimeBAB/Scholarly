// Fetches one paper's record from OpenAlex (cached for a day). The reader, its PDF and the AI share that copy.
import { fetchOpenAlex } from '../openalex/client';
import { WORK_SELECT, type Work } from './mapper';

export const fetchWork = (id: string) =>
  fetchOpenAlex<Work>('work-detail', `works/${id}`, { select: WORK_SELECT }, { next: { revalidate: 86400 } });
