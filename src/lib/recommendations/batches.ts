// Runs the university search batches a few at a time, and stops waiting for them when the time budget runs out.
export async function settleBatches<T, R>(
  batches: T[],
  run: (batch: T) => Promise<R>,
  concurrency: number,
  budgetMs: number,
): Promise<PromiseSettledResult<R>[]> {
  const deadline = Date.now() + budgetMs;
  const results: PromiseSettledResult<R>[] = new Array(batches.length);
  let next = 0;

  // One worker takes the next waiting batch until none are left.
  const worker = async () => {
    while (next < batches.length) {
      const index = next++;
      const left = deadline - Date.now();
      if (left <= 0) { results[index] = { status: 'rejected', reason: new Error('Out of time') }; continue; }
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Out of time')), left); });
      try {
        results[index] = { status: 'fulfilled', value: await Promise.race([run(batches[index]), late]) };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      } finally {
        clearTimeout(timer);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, batches.length) }, worker));
  return results;
}
