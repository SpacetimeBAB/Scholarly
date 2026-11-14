# csp-headers

**Goal:** a nonce-based Content-Security-Policy and a clean set of security headers on every page, with no broken screens.

**Why:** today script-src allows 'unsafe-inline', so any injected script would run, and Supabase session cookies are readable by page scripts by design. A nonce closes that hole.

**Decisions (made; don't relitigate)**
- The nonce CSP lives in proxy.ts and is REMOVED from next.config.ts (two CSPs would both be enforced). A pure `buildCsp({ nonce, isDev, supabaseUrl })` in src/lib/security/csp.ts builds the string so it can be unit-tested.
- proxy.ts creates a per-request nonce (base64 of crypto.randomUUID()), sets it on the forwarded request headers (so Next applies it to its own scripts, plus x-nonce) and on the response. The matcher covers every page route but excludes _next/static, _next/image, favicon, /maplibre/ and other static files. The protected-path redirect, the /api 401 JSON and the Supabase cookie refresh must behave exactly as before.
- Policy: default-src 'self'; script-src 'self' 'nonce-<N>' 'strict-dynamic' (+ 'unsafe-eval' in dev only); style-src 'self' 'unsafe-inline' https://api.maptiler.com (accepted risk: MapLibre and React need inline styles); img-src 'self' data: blob: https://api.maptiler.com; font-src 'self'; connect-src 'self', the origin of NEXT_PUBLIC_SUPABASE_URL, https://api.maptiler.com (+ ws://localhost:* in dev only); worker-src exactly what MapLibre really uses ('self' for /maplibre/, add blob: only if required); object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'. No wildcards. No upgrade-insecure-requests. No CSP report endpoint.
- Kill switch: env CSP_REPORT_ONLY=1 sends Content-Security-Policy-Report-Only instead.
- Nonces force dynamic rendering of every page; accept that.
- Static headers in next.config: X-Content-Type-Options nosniff; Referrer-Policy strict-origin-when-cross-origin; Permissions-Policy camera=(), microphone=(), geolocation=(self), payment=(), usb=(), bluetooth=(); X-Frame-Options DENY; Cross-Origin-Opener-Policy same-origin-allow-popups; Strict-Transport-Security max-age=31536000; includeSubDomains in production only; poweredByHeader: false.
- Any inline script the app renders itself must carry the request nonce. If unsure of this Next version's nonce API, read node_modules/next/dist/docs if present, otherwise do ONE targeted fetch of the Next.js CSP docs page.

**Scope:** src/proxy.ts, utils/supabase/middleware, next.config.ts, the root layout, src/lib/security/csp.ts, tests/csp.spec.ts, and anything else needed to make every page work under the policy. If a page breaks, fix the cause in code; loosen the policy only as a last resort and record it.

**Acceptance (becomes tests/csp.spec.ts)**
1. Pure tests of buildCsp: nonce present, strict-dynamic present, no 'unsafe-inline' inside script-src, object-src 'none', frame-ancestors 'none', Supabase origin and api.maptiler.com in connect-src, no wildcard hosts, 'unsafe-eval' only when isDev, ws://localhost:* only in dev.
2. Walk with the authenticated state: /, login, /dashboard, /dashboard/researchers (map canvas has non-zero size and the style loaded), ?view=saved, /dashboard/papers, ?view=saved. Zero securitypolicyviolation events and zero console errors on every page (a documented allow-list for the known WebGL GPU-stall warning is fine).
3. Two requests to one page get different nonces; the header nonce equals the nonce attribute on the page's inline scripts, and no inline script lacks it.
4. Injection check: setting innerHTML to `<img src=x onerror="window.__xss=1">` leaves window.__xss undefined (inline handlers are blocked) and a violation is reported.
5. Response headers include nosniff, Referrer-Policy, Permissions-Policy with geolocation=(self), X-Frame-Options and Cross-Origin-Opener-Policy; no X-Powered-By; no CSP header set by next.config.
6. Existing tests still pass (full suite once at the end; security.spec last).

**Out of scope:** the style-src 'unsafe-inline' risk, CSP reporting, rate-limit changes.

**Owner checks:** click through the app yourself in dev with DevTools → Console open and look for "Refused to…" messages. Run `npm run build && npm run start` and `curl -sI http://localhost:3000/ | grep -i -E "content-security|strict-transport|x-powered|cross-origin"` (expect a nonce, no unsafe-eval, HSTS, no X-Powered-By). Do the final check on a Vercel preview with real HTTPS and the production MapTiler key restriction. If pages go blank, set CSP_REPORT_ONLY=1 and paste me the violations.