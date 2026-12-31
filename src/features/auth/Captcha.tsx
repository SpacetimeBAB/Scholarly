'use client';

// Cloudflare Turnstile's "are you a person" check on sign-up, log-in and password reset. Shows nothing and asks for no
// token until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set, so it can be switched on in step with Supabase's CAPTCHA setting.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export const turnstileSiteKey = () => process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null;

type Widget = { render: (el: HTMLElement, options: Record<string, unknown>) => string; reset: (id?: string) => void; remove: (id?: string) => void };
declare global { interface Window { turnstile?: Widget } }

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<Widget> | null = null;

// Loads Cloudflare's script once, however many cards ask for it
function loadTurnstile(): Promise<Widget> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile did not start')));
    script.onerror = () => { loading = null; reject(new Error('Turnstile did not load')); };
    document.head.appendChild(script);
  });
  return loading;
}

export type CaptchaHandle = { reset: () => void };

// onToken gets the one-use token (or null when it expires or the check fails); each token works for one request
const Captcha = forwardRef<CaptchaHandle, { onToken: (token: string | null) => void; onProblem: () => void /* the check can't run here */ }>(function Captcha({ onToken, onProblem }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<{ api: Widget; id: string } | null>(null);
  const callbacks = useRef({ onToken, onProblem });
  callbacks.current = { onToken, onProblem };
  const siteKey = turnstileSiteKey();

  useImperativeHandle(ref, () => ({
    reset() { callbacks.current.onToken(null); if (widget.current) widget.current.api.reset(widget.current.id); },
  }), []);

  useEffect(() => {
    if (!siteKey || !box.current) return;
    let gone = false;
    void loadTurnstile().then((api) => {
      if (gone || !box.current) return;
      const id = api.render(box.current, {
        sitekey: siteKey,
        theme: 'light',
        callback: (token: string) => callbacks.current.onToken(token),
        'expired-callback': () => callbacks.current.onToken(null),
        'error-callback': () => { callbacks.current.onToken(null); callbacks.current.onProblem(); },
      });
      widget.current = { api, id };
    }).catch(() => callbacks.current.onProblem());
    return () => { gone = true; if (widget.current) widget.current.api.remove(widget.current.id); widget.current = null; };
  }, [siteKey]);

  return siteKey ? <div ref={box} aria-label="Security check" style={{ minHeight: 65, display: 'flex', justifyContent: 'center' }} /> : null;
});

export default Captcha;
