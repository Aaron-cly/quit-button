# 05 — Weekend Implementation & Verification Checklist

> **Parent Index:** [README.md](./README.md)

---

## Day 1 — Scaffold, Edge Backend, Templates & Overhead Desk Cockpit (~6–8 hrs)

- [ ] **1. Project Scaffold & Cloudflare Config**
  - Initialize Vite + React + TypeScript + Tailwind CSS + Wrangler inside `the-quit-button/`.
  - Configure `wrangler.jsonc` with Static Assets (`directory: "./dist"`) and `QuitHubDO` Durable Object SQLite migration (`new_sqlite_classes: ["QuitHubDO"]`).
  - Create `src/config.ts` with single configurable `SITE_URL = 'thequitbutton.app'` and `PRESENCE_THRESHOLD = 15`.

- [ ] **2. Durable Object Realtime Backend (`worker/quitHub.ts` & `worker/index.ts`)**
  - Implement WebSocket Hibernation (`/ws`), SQLite 5-minute rolling buckets (`288` buckets), `all_time_sent`, `last_signal_at`, and 20-event ring buffer.
  - Extract `request.cf.city` + playful fallback locations; enforce server-side `activeUsers < 15 ? null : count` masking.
  - Implement origin validation, schema validation, per-socket / per-`ipHash` rate limiting, and 500ms viral spike coalescing.
  - Wire HTTP fallbacks (`GET /api/state`, `POST /api/press`, `POST /api/sent`) for corporate networks blocking WSS.

- [ ] **3. Author the 36-Template Matrix (`src/data/templates.ts`)**
  - Hand-write all 36 bespoke resignation templates (`8 culprit tags + general × 4 spice levels`).
  - Verify every template stays within **35–95 words** and cleanly interpolates `{bossName}`, `{yourName}`, `{lastDay}`, and `{reasonClause}`.

- [ ] **4. Cockpit UI, `4:47` Clock & Overhead Desk Button C**
  - Implement `TopUtilityBar`, `OfficeWallClock` (collision-free flex placement beside `<h1>`), `EditorialTelemetry`, `CulpritConsole`, and `RepeatCallout` using the locked Dark/Light CSS tokens from [02-visual-and-ui-design-spec.md](./02-visual-and-ui-design-spec.md).
  - Build `OverheadDeskStage` (`460:420` Scene 1 **Next to Keyboard** inline SVG + compact matte-graphite Button C housing + frosted 3D flip-up acrylic guard + armed desk glow spill + floating desk status pill).
  - Build Web Audio API synthesizer (`src/lib/sound.ts`) and wire up `SFX: ON / MUTED` toggle + `navigator.vibrate`.

---

## Day 2 — Resignation Drawer, 4:5 Share Card, Verification & Deploy (~6–8 hrs)

- [ ] **5. Resignation Drawer & Hold-to-Send Flow**
  - Build peekable bottom sheet (`FIRED`) → expandable `ResignationDrawer` (`DRAWER_EXPANDED`) using the preserved dark Hardware C styling.
  - Build `SpiceDial` (Levels 1–4), structured inline inputs (`Boss's Name`, `Your Name`, `Last Day` auto `+14d`, optional `Reason`), `Copy Text`, and `Open in Email (mailto:)`.
  - Build `HoldConfirmButton` (1.5s pointer & keyboard hold with rising synth swell, progress fill, 1-per-device `localStorage` lock, `"EJECTION CONFIRMED"` banner, and global broadcast).

- [ ] **6. Native 4:5 Canvas Share Card (`src/lib/shareCard.ts`)**
  - Implement `1080×1350px` Canvas renderer (`await document.fonts.ready`) with deterministic word-wrapping, optional `TRIGGER:` stamp, live 24h count, and `SITE_URL`.
  - Wire `navigator.canShare({ files })` on mobile + PNG download fallback on desktop.

- [ ] **7. Verification Matrix (`wrangler dev`)**
  - [ ] **Visual parity:** Matches [cockpit_locked_next_to_keyboard.html](./reference/cockpit_locked_next_to_keyboard.html) on desktop (`960px+`) and mobile (`390px`) in both Dark (Overtime) and Light (Daylight) modes with zero overlap on the `4:47` wall clock or desk props.
  - [ ] **Realtime sync:** Open 2+ browser tabs — pressing QUIT in Tab A increments rolling 24h counter and prepends event in Tab B within 100ms; confirming "Actually Sent It" broadcasts highlighted emerald event globally.
  - [ ] **Cold-start honesty:** Verify `activeUsers` is `null` in WS frames below 15 connections and shows `Last signal Xm ago`.
  - [ ] **HTTP fallback:** Block `/ws` in DevTools Network tab — verify `GET /api/state`, `POST /api/press`, and `POST /api/sent` keep full functionality intact.
  - [ ] **Share Card edge cases:** Test longest template (Level 4) with 32-char names on desktop Chrome and iOS Safari — verify zero text clipping.
  - [ ] **Accessibility & reduced motion:** Verify keyboard operation of guard/button/hold switch and `prefers-reduced-motion` pauses clock tick, steam, shake, and jostle.

- [ ] **8. Production Pre-Launch**
  - Set final domain in `src/config.ts` (`SITE_URL`) and `index.html` OG/Twitter metadata.
  - Deploy via `wrangler deploy`, bind custom domain in Cloudflare, and run mobile Safari + mobile Chrome + desktop smoke test.
