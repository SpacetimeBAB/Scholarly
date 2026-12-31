// Seeded random numbers: the same seed gives the same page on the server and in the browser (no hydration mismatch).
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
