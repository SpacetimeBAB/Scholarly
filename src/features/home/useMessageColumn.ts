// Which column the founder's message sits in: beside the headline on desktop and tablet, above it on a phone (one column).
import { useSyncExternalStore } from 'react';
import { HERO_COLUMN } from './layout';

const PHONE = '(max-width: 560px)';
const TABLET = '(max-width: 900px)';

const subscribe = (notify: () => void) => {
  const queries = [window.matchMedia(PHONE), window.matchMedia(TABLET)];
  queries.forEach((query) => query.addEventListener('change', notify));
  return () => queries.forEach((query) => query.removeEventListener('change', notify));
};
// Tablet shows the first and third columns only (the headline is in the third), so the first column is the one beside it
const read = () => (window.matchMedia(PHONE).matches ? HERO_COLUMN : window.matchMedia(TABLET).matches ? 0 : 1);

export const useMessageColumn = () => useSyncExternalStore(subscribe, read, () => 1);
