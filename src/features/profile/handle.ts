// Personal @name links: the rules a name must follow, and the name we suggest.
// The database (claim_profile_handle) has the final say; keep these in step with it.

export const HANDLE_CHANGE_DAYS = 30;

export const isHandle = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_]{3,30}$/.test(value) && !/\d{7}/.test(value.replaceAll('_', ''));

export const HANDLE_PROBLEMS: Record<string, string> = {
  invalid: 'Use 3 to 30 letters, numbers or _, without a long run of numbers.',
  reserved: 'That name is set aside. Try another one.',
  taken: 'That name is taken. Try another one.',
  too_soon: `You can change your name once every ${HANDLE_CHANGE_DAYS} days.`,
};

// Suggests a name like JeremiasB4821: first name, last initial and random digits, so nobody is nudged to use a birthday.
export function suggestHandle(name: string, random = crypto.getRandomValues(new Uint32Array(1))[0]): string {
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).map((w) => w.replace(/[^A-Za-z]/g, '')).filter(Boolean);
  const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
  const first = capital(words[0] ?? 'Student').slice(0, 24);
  const initial = words.length > 1 ? words[words.length - 1].charAt(0).toUpperCase() : '';
  return `${first}${initial}${1000 + (random % 9000)}`;
}
