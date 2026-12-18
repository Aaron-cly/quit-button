# Project Rules

## Prioritize Phone View (Mobile-First)

Treat phone viewports as the primary experience for all UI, layout, and interaction decisions:

1. **Design mobile-first:**
   - Optimize layouts, spacing, typography, and visual hierarchy for narrow portrait phone screens first (e.g. ~375–430px width), then progressively enhance for larger screens (`sm:` / `md:` / desktop) without compromising the phone experience.
   - Avoid horizontal overflow, cramped controls, hover-only interactions, or desktop-sized elements that feel awkward on a phone.
2. **Optimize for touch and mobile browsers:**
   - Keep interactive controls thumb-friendly with comfortable touch targets and spacing.
   - Respect mobile viewport behavior (e.g. `dvh`/`svh` over fixed `vh` where appropriate, safe-area insets, and avoiding accidental zoom/scroll issues).
3. **Verify on phone view first:**
   - When reviewing or testing UI changes, check mobile viewport sizing and interactions first before desktop.

## Local Development Server & Phone Access

When starting the local dev servers for this project:

1. **Start both the worker and Vite:**
   - Run `npm run dev:worker` so `wrangler dev` listens on `127.0.0.1:8787` (required for `/api` and `/ws` proxies in `vite.config.ts`).
   - Run `npm run dev -- --host` so Vite binds to all network interfaces instead of only `[::1]`, allowing access from a phone on the same Wi-Fi network as well as `127.0.0.1` / `localhost`.
2. **Share the LAN URL for phone testing:**
   - Check the machine's Wi-Fi IP (e.g. `ipconfig getifaddr en0`) and share `http://<LAN-IP>:<port>/` (using the `Network:` port printed by Vite) along with the local URL.
