// Checks what a student is about to share before the server stores it.
import { hasContactDetails, missingForPublish, readFigures, readProfile, type Figure, type Profile } from '../../storage/profile';

export const MAX_SHARED_BYTES = 2_500_000;
export type SharedPaper = { profile: Profile; figures: Figure[] };

const from = (value: unknown) => ({ getItem: () => JSON.stringify(value ?? null), setItem: () => {} });

// Rebuilds the paper from known fields only, so nothing unexpected is ever stored or shown.
export function cleanShared(body: unknown): SharedPaper | { problem: string } {
  const input = (typeof body === 'object' && body !== null ? body : {}) as { profile?: unknown; figures?: unknown };
  const profile = readProfile(from(input.profile));
  const figures = readFigures(from(input.figures)).filter((f) => /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(f.image));
  if (!profile.published || missingForPublish(profile).length) return { problem: 'Publish your paper before sharing it.' };
  if (hasContactDetails(profile, figures)) return { problem: 'Take out email addresses, phone numbers, social handles and street addresses before sharing.' };
  profile.published = { ...profile.published, signature: '' };
  return { profile, figures };
}
