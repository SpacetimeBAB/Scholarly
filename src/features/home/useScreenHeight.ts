// Holds Home's screen height still on touch devices. iPad browsers (Chrome especially) resize the page as their
// toolbar slides away on scroll, which moved the paper and the story under the reader's finger.
// Only a real change of shape (turning the device, resizing the window) sets a new height, as --screen.
import { useLayoutEffect } from 'react';

export function useScreenHeight() {
  useLayoutEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return; // with a mouse, the CSS default follows the window
    if (window.location.pathname === '/width-test-home') return; // TEMPORARY test page, remove with it
    const root = document.documentElement;
    let width = 0;
    let height = 0;
    let settle: number[] = [];
    const set = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      root.style.setProperty('--screen', `${height}px`);
    };
    const check = () => {
      if (window.innerWidth !== width) {
        set();
        // Some browsers report the old height for a moment while the device turns
        settle.forEach(window.clearTimeout);
        settle = [350, 1000].map((ms) => window.setTimeout(set, ms));
        return;
      }
      // Same width: a toolbar (small change) or a keyboard (someone is typing) is left alone
      const typing = document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
      if (!typing && Math.abs(window.innerHeight - height) > height * 0.25) set();
    };
    set();
    window.addEventListener('resize', check);
    return () => {
      settle.forEach(window.clearTimeout);
      window.removeEventListener('resize', check);
      root.style.removeProperty('--screen');
    };
  }, []);
}
