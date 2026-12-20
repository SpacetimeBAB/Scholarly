// Scribble generator: turns a word length into a hand-drawn looking squiggle (an SVG path), so unread text looks like illegible handwriting.
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const HEIGHT = 24;

export function scribblePath(width: number, seed: number): string {
  const random = seeded(seed);
  const mid = HEIGHT / 2;
  let x = 0;
  let d = `M0 ${mid}`;
  while (x < width) {
    const step = 5 + random() * 7;
    const nextX = Math.min(width, x + step);
    const control = x + (nextX - x) / 2;
    const peak = mid + (random() - 0.5) * HEIGHT * 0.9;
    d += ` Q${control.toFixed(1)} ${peak.toFixed(1)} ${nextX.toFixed(1)} ${(mid + (random() - 0.5) * 6).toFixed(1)}`;
    x = nextX;
  }
  return d;
}

export const SCRIBBLE_HEIGHT = HEIGHT;
