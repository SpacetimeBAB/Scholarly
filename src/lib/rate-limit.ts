const requests = new Map<string, { count: number; resetAt: number }>();

const MAX_KEYS = 5_000;

// Allows `limit` calls (or `cost` units) per key per window (kept in this server instance's memory)
export function checkRateLimit(key: string, limit = 30, windowMs = 60_000, cost = 1): boolean {
  const now = Date.now();
  // Drop expired windows once the map grows large, so one-off visitors don't pile up
  if (requests.size >= MAX_KEYS) {
    for (const [stored, entry] of requests) if (entry.resetAt <= now) requests.delete(stored);
  }
  const current = requests.get(key);
  if (!current || current.resetAt <= now) {
    requests.set(key, { count: cost, resetAt: now + windowMs });
    return true;
  }
  if (current.count + cost > limit) return false;
  current.count += cost;
  return true;
}

// Gives back one unit, for a try that was refused and so shouldn't count.
export function refundRateLimit(key: string) {
  const current = requests.get(key);
  if (current && current.count > 0) current.count -= 1;
}
