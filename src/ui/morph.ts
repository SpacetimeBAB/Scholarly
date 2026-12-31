// Morph: makes a box look like it grows out of a smaller one (a paper's cover, the notes button) and shrinks back into it.
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'; // the same curve the nav highlight slides with
const MS = 320;

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Animates `el` between the small box `small` and its own place. Only transform, clip and opacity move.
 * `face` is what the small box looks like; it rides along and fades so one turns into the other.
 */
export function morph(el: HTMLElement, small: DOMRect, { closing = false, face }: { closing?: boolean; face?: HTMLElement | null } = {}): Promise<void> {
  const timing: KeyframeAnimationOptions = { duration: MS, easing: EASE, fill: 'both' };
  if (reducedMotion()) {
    const fade = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, direction: closing ? 'reverse' : 'normal', fill: 'both' });
    return fade.finished.then(() => fade.cancel(), () => {});
  }
  el.getAnimations().forEach((a) => a.cancel()); // measure the box itself, not a half-finished move
  const big = el.getBoundingClientRect();
  const scale = small.width / big.width;
  // Only the part of the big box that is on screen shows at full size
  const top = Math.max(0, -big.top);
  const bottom = Math.max(0, big.bottom - window.innerHeight);
  const shrunk = { transformOrigin: '0 0', transform: `translate(${small.left - big.left}px, ${small.top - big.top}px) scale(${scale})`, clipPath: `inset(0px 0px ${Math.max(0, big.height - small.height / scale)}px 0px round ${12 / scale}px)` };
  const grown = { transformOrigin: '0 0', transform: 'translate(0px, 0px) scale(1)', clipPath: `inset(${top}px 0px ${bottom}px 0px round 12px)` };
  // Reversing keyframes (not direction) keeps the ease-out feel both ways
  const main = el.animate(closing ? [grown, shrunk] : [shrunk, grown], timing);
  el.animate(closing ? [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1 }], timing);

  let ghost: HTMLElement | null = null;
  if (face) {
    ghost = face.cloneNode(true) as HTMLElement;
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, { position: 'fixed', left: `${small.left}px`, top: `${small.top}px`, width: `${small.width}px`, height: `${small.height}px`, margin: '0', zIndex: '45', pointerEvents: 'none', transformOrigin: '0 0', visibility: 'visible', transition: 'none' });
    document.body.append(ghost);
    const on = { transform: 'translate(0px, 0px) scale(1)', opacity: 1 };
    const off = { transform: `translate(${big.left - small.left}px, ${big.top + top - small.top}px) scale(${1 / scale})`, opacity: 0 };
    ghost.animate(closing ? [off, { opacity: 0, offset: 0.4 }, on] : [on, { opacity: 0, offset: 0.6 }, off], timing);
  }
  return main.finished.then(() => {}, () => {}).then(() => {
    el.getAnimations().forEach((a) => a.cancel());
    ghost?.remove();
  });
}
