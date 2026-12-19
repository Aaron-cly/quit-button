# 01 — Product & UX Choreography Specification

> **Parent Index:** [README.md](./README.md)

---

## 1. Product Purpose & Core Principles

**The Quit Button** is a zero-friction, zero-PII, single-purpose viral web app built around two immediate emotional payoffs:
1. **Collective Solidarity:** Instant proof you are not the only person staring at the clock at 4:47 PM wishing a meeting had been an email (rolling 24h counter, all-time "actually sent it" irony counter, and honest live/recent event log).
2. **Immediate Catharsis & Utility:** Lifting a frosted acrylic safety guard, slamming a tactile red abort button sitting right next to an office keyboard, and receiving an immediately usable (or group-chat-worthy) resignation email draft + 4:5 shareable image card.

**Non-Negotiable V1 Principles:**
- **Zero sign-up, zero PII:** No accounts, no email collection, no persistent raw IPs.
- **Zero fake numbers:** Never fabricate live viewer counts or synthetic events; show honest persisted history (rolling 24h + cumulative all-time presses) and mask live concurrency below 3 connections.
- **Instant tactile delight:** First meaningful interaction works offline and with zero audio file latency (Web Audio API synthesis).

---

## 2. Core Interaction State Machine

```mermaid
stateDiagram-v2
    [*] --> DISARMED
    DISARMED --> ARMED : "Tap / click frosted acrylic cover"
    ARMED --> DISARMED : "Tap 'Re-latch' in desk status pill"
    ARMED --> FIRED : "Slam vermilion QUIT button"
    FIRED --> FIRED : "Keep mashing button (local impacts + shake + desk jostle)"
    FIRED --> DRAWER_EXPANDED : "Tap 'OPEN DRAFT ↑' on peekable bottom sheet"
    DRAWER_EXPANDED --> FIRED : "Tap '↓ BACK TO BUTTON'"
    DRAWER_EXPANDED --> EJECTION_CONFIRMED : "Hold 'I ACTUALLY SENT IT' for 1.5s"
    EJECTION_CONFIRMED --> DRAWER_EXPANDED : "Return to letter / export 4:5 share card"
```

### State Transition Rules
- **Tapping the red button while `DISARMED`:** Safety cover blocks direct click (or gracefully triggers arming on keyboard focus) so the two-stage tactile ritual is preserved.
- **First slam (`ARMED` → `FIRED`):**
  - Plays heavy mechanical slam SFX + `navigator.vibrate([35, 20, 15])`.
  - Triggers button housing shake (`160ms`) and subtle overhead desk prop jostle (`190ms`).
  - Optimistically increments local counter and dispatches `{ type: "press", culprit }` (subject to server cooldown).
  - Slides up the **Peekable Bottom Sheet** (`DRAFT READY // LEVEL 1: HR-SAFE` + Subject preview + `OPEN DRAFT ↑`) while keeping the overhead desk & button completely mashable above it.
- **Subsequent slams (`FIRED` → `FIRED`):**
  - Unrestricted locally! Increments session `localImpacts` badge (`02×`, `03×`, ...) inside the desk status pill, plays slam SFX, shakes housing, and jostles desk props.
  - Global broadcast remains server-throttled (`1 / 60s` per socket) silently with zero error toasts.

---

## 3. Section Order & Responsive Viewport Choreography

### Desktop Hero (`>= 768px`, `max-w-[960px]`)
Asymmetric 2-column hero (`1.02fr` left editorial wall / `1.06fr` right overhead desk stage):
1. **Top Utility Hairline Bar:** Left metadata (`v1.0 · Zero sign-up · Real-time solidarity`); right `SFX: ON / MUTED` button.
2. **Left Column — Block A (Story):** Display serif headline (`The Quit Button`) + collision-free ticking `4:47` analog wall clock on the right + concise 2-line editorial lede + conditional `RepeatCallout` banner.
3. **Left Column — Block C (Telemetry):** Unboxed two-counter irony (`Want to quit in the last 24h` vs. `Actually sent the email`) + compact `Top reasons · 24h` meter bar (hidden on cold start) + hairline divider + honest presence indicator + 3-row deduplicated live dispatch log.
4. **Right Column — Block B (Overhead Desk & Button C):** Spans both rows (`grid-row: 1 / span 2`). Houses the `460:420` **Next to Keyboard (Overhead Desk)** scene with Button C seated directly on the desk mat and the compact floating desk status pill below it.
5. **Section 2 — Under-Desk Culprit Console:** Full-width darker/contrasting under-desk band containing the optional 8 hairline culprit chips (`What pushed you over the edge?`) + live selected tag readout.

### Mobile Hero (`< 768px`, thumb-first order)
Single-column vertical stack:
1. Top Utility Bar (`v1.0 · Zero sign-up · Real-time solidarity` + `SFX: ON`)
2. **Block A:** Title + `4:47` Wall Clock + Lede (+ RepeatCallout if active)
3. **Block B:** **Next to Keyboard (Overhead Desk)** with Button C immediately reachable in the thumb zone
4. **Block C:** Unboxed Two-Counter Irony + Quiet Live Signal Log
5. **Section 2:** Under-Desk Culprit Chips

---

## 4. Cold-Start & Honest Telemetry Rules

- **Counter #1 (`Want to quit in the last 24h`):** Rolling 24-hour total computed from 288 × 5-minute buckets (eliminates UTC midnight cliff).
- **Counter #2 (`Total presses all time`):** Cumulative SQLite `meta` key (`all_time_presses`) incremented on each accepted press so quiet days never decay back to `0`. Before the first real press (`allTimePresses === 0`), displays a calm `"First on shift"` cold-start block instead of `0 | 0`.
- **Top Reasons (Rolling 24h):** Derived strictly from persisted `culprit_buckets` (at most 1 culprit vote per accepted press; switching culprits within an active signal shifts the existing vote rather than double-counting). Displays the top 3 non-zero culprits with rounded share percentages against all tagged presses, highlighting the visitor's active culprit in `--accent`. Hidden when empty (quiet 1-line hint when `wantToQuit24h > 0`).
- **Presence Threshold (Enforced Server-Side):**
  - `activeUsers >= 3`: pulsing green dot + `[N] clicking right now · Live`.
  - `activeUsers < 3`: steady teal dot + `Last signal [Xm ago] · Recent log` (or `Last signal just now · Live log`). Server sends `activeUsers: null` (and `u: null` on delta ticks when dropping below `3`) so real low-concurrency counts are never exposed in frames or UI.
- **Deduplicated Live Dispatch Log (3 visible rows from 20-event server ring buffer):**
  - Two-layer deduplication: server-side in-place upsert for repeated presses / culprit updates / desk milestones (`desk-shattered` at 10×, `button-broken` at 40×) from the same RAM-salted ephemeral `actor_key` within 15 minutes; client-side consecutive same-city collapsing for matching `(culprit, milestone)` `'press'` rows.
  - Bare press (single / grouped): `**Hong Kong** · Hit the button · Just now` / `**Hong Kong** · 4 presses · Just now`
  - Culprit press: `**Tokyo** · "Micromanager" · 2m ago`
  - Desk milestone (enriched in place via `enrich`): `**Hong Kong** · Shattered the desk — "Pointless meeting" · 1m ago` / `**Austin** · Broke the button (40×) — "RTO mandate" · 4m ago`
  - Live WebSocket press/enrichment: highlighted vermilion left border; historical milestones use teal; confirmed ejections stay distinct and never collapse (`**London** · Ejection confirmed · Lvl 2 · 19m ago` in emerald).

---

## 5. Tactile Audio & Haptics Spec (`src/lib/sound.ts`)

100% client-side **Web Audio API synthesis** (zero external audio files). `AudioContext` initializes/resumes on the first user gesture (lifting the acrylic guard or toggling a chip). Sound defaults to **ON** with a persistent `SFX: ON / MUTED` toggle.

| Interaction | Synthesized Audio Profile | Visual / Haptic Feedback |
| :--- | :--- | :--- |
| **Lift / re-latch acrylic guard** | Triangle wave sweep `1600 Hz → 420 Hz` (45ms) + crisp latch envelope | 3D spring hinge `rotateX(112deg)` + desk red glow spill + `vibrate(15)` |
| **Slam QUIT button** | Dual-layer impact: `115 Hz → 36 Hz` sine sub-thump (140ms) + `740 Hz → 180 Hz` square switch snap (35ms) | Button depression (`translateY(5px)`), housing shake (`160ms`), overhead desk jostle (`190ms`), `vibrate([35, 20, 15])` |
| **Toggle culprit chip** | Sine detent click (`860 Hz` select / `540 Hz` deselect, 25ms) | High-contrast active chip inversion + `vibrate(10)` |
| **Switch Spice Level (1–4)** | Pitch-stepped detent click (`420 Hz + level × 110 Hz`, 25ms) | Active level border/text tint shifts (`Sky → Cyan → Amber → Vermilion`) |
| **Hold "I ACTUALLY SENT IT" (1.5s)** | Rising low-pass synth swell over `1500ms` (aborts cleanly on early release) | Horizontal emerald fill bar + status text (`HOLDING... KEEP GOING`) |
| **Ejection Confirmed** | Warm dual-tone triangle chime (`523.25 Hz` C5 → `783.99 Hz` G5, 450ms) | Emerald banner `✓ EJECTION CONFIRMED // GODSPEED` + `vibrate([40, 40, 80])` |

---

## 6. `localStorage` Repeat-Visit Escalation (`src/lib/storage.ts`)

Stored under key `quit_button_v1`:

```ts
export interface LocalUserState {
  firstPressDate: string;      // YYYY-MM-DD
  pressDays: string[];         // Unique YYYY-MM-DD dates pressed
  totalLocalPresses: number;   // Cumulative local impacts
  hasSentEmail: boolean;       // 1-per-device guard for Counter #2
  sentTimestamp?: number;
  soundMuted: boolean;
  surfacePreference?: 'dark' | 'light';
  lastFields: {
    bossName: string;
    yourName: string;
    lastDay: string;
  };
}
```

**Escalating Callout Priority (rendered in `RepeatCallout` below lede):**
1. `hasSentEmail === true`: `"Departure logged. Welcome to the other side."`
2. `pressDays.length >= 5`: `"You've hit this on ${n} different days since ${formattedDate}. Just send Level 2 already."`
3. `pressDays.length >= 2`: `"Back again? Day ${n} since ${formattedDate}. Still pretending it's fine?"`
4. `sessionImpacts >= 4`: `"${sessionImpacts} impacts this session. Your keyboard didn't schedule that meeting."`
5. Default: hidden (clean first-visit screen).

---

## 7. Launch Strategy & V1.1 Backlog

### Optimal Launch Window
- **Primary:** **Sunday 6:00 PM – 8:30 PM ET** (peak *Sunday Scaries*) or **Monday 8:30 AM – 10:00 AM ET** (first pointless standup).
- **Avoid:** Friday afternoon (payday/weekend emotional amnesia).

### Channel Angles
1. **Hacker News (`Show HN`):** Zero-PII, zero-LLM architecture (Cloudflare Durable Objects WebSocket Hibernation + Web Audio synthesis + 36 hand-written templates + inline SVG desk).
2. **Reddit (`r/InternetIsBeautiful`, `r/antiwork`, `r/corporate`, `r/SideProject`):** Lead with the "Two-Counter Irony" + 8-second audio-on clip of flipping the acrylic guard and slamming the desk button.
3. **Threads / X / Reels / TikTok:** Short vertical screen recording (SFX on) paired with a Level 3 or Level 4 exported 4:5 Share Card.

### V1.1 Backlog (Explicitly Deferred)
- **30-Day Email Check-In:** Optional single email input (*"Email me this draft again in 30 days to see if I'm still here"*) via Resend + D1/KV + Cloudflare Cron Trigger + auto-delete after send.
- **Additional Desk Skins:** Optional unlockable/toggleable alternate desk views (e.g., *Cubicle Desk & Zoom Monitor*, *Overtime Laptop Desk*) if users request them.
- **Anonymous Aggregate Insights:** Weekly "Peak Quitting Hour" and "Top Culprit of the Week" chart from non-PII bucket data.
