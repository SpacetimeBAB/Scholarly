# location

Behavior decisions for location, kept from the pre-V2 brief. Check them against the V2 code before relying on any being built.

- Only a geohash (precision 5) and a place label are kept. The map circle, marker and "Back to my area" all use the geohash cell center, and appear on every load without a click or hover, even on a slow network. Loading a saved location makes no geolocation call and no profile write.
- "Use my location": call `getCurrentPosition` directly in the click handler (no `await` before it) with `enableHighAccuracy: false`, `timeout: 15000`, `maximumAge: 600000`. Show "Finding you…" (aria-live, button disabled) within 300 ms; after 15 s offer City/ZIP.
- If permission is already denied, skip the call and show platform steps (iOS: Settings → Privacy & Security → Location Services → Safari Websites; Android: Chrome → Site settings → Location).
- Error code 1 → permission steps, 2 → City/ZIP, 3 → retry or City/ZIP. Every failure message includes a one-tap City/ZIP button.
- In-app browsers (FBAN, FBAV, Instagram, Line, MicroMessenger…): "Open this page in Safari or Chrome to use your location, or enter your city or ZIP."
- Owner check on a real phone: allow, deny and in-app browser cases.
