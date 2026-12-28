// Removes one deleted account's copies from this browser. Signed-out work and other accounts' copies stay.
export function forgetAccount(storage: Pick<Storage, 'length' | 'key' | 'removeItem'>, account: string) {
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
  for (const key of keys) if (key && (key.endsWith(`:${account}`) || key.includes(`:${account}:`))) storage.removeItem(key);
}
