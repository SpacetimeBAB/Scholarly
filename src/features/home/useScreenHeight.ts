// Holds Home's screen height still on touch devices. iPad browsers (Chrome especially) resize the page as their
// toolbar slides away on scroll, which moved the paper and the story under the reader's finger.
// Only a real change of shape (turning the device, resizing the window) sets a new height, as --screen.
import { useLayoutEffect } from 'react';
import { SETTLED } from '../../ui/RotationFix';

export function useScreenHeight() {
  useLayoutEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return; // with a mouse, the CSS default follows the window
    const root = document.documentElement;
    let width = 0;
    let height = 0;
    let settle = 0;
    const set = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      root.style.setProperty('--screen', `${height}px`);
    };
    const check = () => {
      if (window.innerWidth !== width) {
        set();
        // Some browsers report the old height for a moment while the device turns
        window.clearTimeout(settle);
        settle = window.setTimeout(set, 350);
        return;
      }
      // Same width: a toolbar (small change) or a keyboard (someone is typing) is left alone
      const typing = document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
      if (!typing && Math.abs(window.innerHeight - height) > height * 0.25) set();
    };
    set();
    window.addEventListener('resize', check);
    window.addEventListener(SETTLED, set);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener('resize', check);
      window.removeEventListener(SETTLED, set);
      root.style.removeProperty('--screen');
    };
  }, []);
}
