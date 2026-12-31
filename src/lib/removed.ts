// Removal list: researchers who asked not to be shown. Add their OpenAlex ids (like "A5012345678") to
// data/removed-researchers.json, including any second record OpenAlex holds for the same person.
import list from '../../data/removed-researchers.json';

export const REMOVED_RESEARCHERS: ReadonlySet<string> = new Set((list as string[]).map((id) => id.trim().toUpperCase()));

// Accepts a bare id or an OpenAlex address
export const isRemoved = (id: string | null | undefined, removed = REMOVED_RESEARCHERS) => removed.has((id ?? '').split('/').pop()!.toUpperCase());
