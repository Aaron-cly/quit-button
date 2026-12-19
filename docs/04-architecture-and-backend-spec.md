# 04 — System Architecture & Backend Specification

> **Parent Index:** [README.md](./README.md)  
> **Network & Bandwidth Design (v2):** See [06-network-design.md](./06-network-design.md) for the current compact wire protocol (`t: 'i'` / `t: 'd'`, 1-byte `'p'` heartbeats), Option A deferred client flush, adaptive dirty-only broadcast ticks, RAM-first `HubEngine` + batched SQLite flushes, 3s edge caching on `GET /api/state`, and lazy bundle splitting.

---

## 1. High-Level Edge Architecture

Single-vendor deployment on **Cloudflare Workers** serving both the Vite/React SPA via **Workers Static Assets** and real-time stateful coordination via a global singleton **Durable Object (`QuitHubDO`)** using the **WebSocket Hibernation API** and built-in **SQLite storage**.

```mermaid
flowchart LR
    User["Browser / Mobile SPA (Vite + React + TS)"] -->|"HTTPS Static Assets"| CFWorker["Cloudflare Worker (Edge Entry)"]
    User -->|"WSS /ws + request.cf.city"| CFWorker
    User -.->|"Corporate Firewall Fallback (GET/POST /api/*)"| CFWorker
    CFWorker -->|"Route to Global Singleton"| DO["QuitHubDO (Durable Object · WebSocket Hibernation)"]
    DO -->|"Persist 5m Buckets, All-Time Sent & 20-Event Log"| Storage["DO Built-in SQLite Storage"]
    DO -->|"Broadcast Press / Ejection / Presence"| User
```

### Why Cloudflare Workers + Durable Objects Wins for V1
- **Single deploy (`wrangler deploy`):** Zero separate frontend/backend hosting or CORS headaches.
- **Zero external DB credentials:** Durable Object SQLite handles atomic counters, rolling 24h buckets, and the 20-event log directly at the edge.
- **WebSocket Hibernation API:** Idle sockets consume near-zero compute while maintaining exact live socket counts (`ctx.getWebSockets().length`) and sub-100ms broadcasts.
- **Free Edge Geolocation:** `request.cf?.city` (and `country`) attached automatically on upgrade/request with zero third-party APIs.

---

## 2. Durable Object Data Model (`QuitHubDO`)

SQLite tables initialized in `QuitHubDO` constructor via `ctx.blockConcurrencyWhile`:

1. **`press_buckets` (Rolling 24h Counter):**
   - Schema: `bucket_id INTEGER PRIMARY KEY, count INTEGER NOT NULL`
   - `bucket_id = Math.floor(Date.now() / 300_000)` (5-minute buckets).
   - Rolling 24h total = `SELECT COALESCE(SUM(count), 0) FROM press_buckets WHERE bucket_id > ?` (`currentBucketId - 288`).
   - Lazy prune buckets older than 25h (`bucket_id < currentBucketId - 300`) on writes or scheduled DO `alarm()`.
   - Eliminates UTC midnight cliffs while keeping table size `<= 300` rows.

2. **`meta` (All-Time Presses, Sequence & Last Signal):**
   - Schema: `key TEXT PRIMARY KEY, value INTEGER NOT NULL`
   - Keys: `all_time_presses` (cumulative real button presses, upgraded from `SUM(press_buckets.count)` if absent), `event_seq` (monotonic event ID sequence), `last_signal_at` (Unix ms timestamp of most recent real press/enrichment).

3. **`recent_events` (20-Event Ring Buffer):**
   - Schema: `seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT, kind TEXT, location TEXT, culprit TEXT, spice INTEGER, ts INTEGER`
   - After insert, delete rows outside the 20 newest (`DELETE FROM recent_events WHERE seq NOT IN (SELECT seq FROM recent_events ORDER BY seq DESC LIMIT 20)`).
   - Delivered immediately on `init` / `GET /api/state` so quiet hours still show honest real activity.

---

## 3. Geolocation & Zero-PII Privacy Policy

- On WebSocket upgrade (`/ws`) or HTTP fallback (`/api/press`, `/api/sent`), read `request.cf`:
  1. Prefer `request.cf.city` (trimmed, sanitized ASCII/Unicode safe string, max 32 chars).
  2. If missing, map top `request.cf.country` codes or omit city name cleanly.
  3. If unavailable (local dev, privacy relay, VPN), pick a deterministic-per-session playful fallback from:
     `["an open-plan office", "a Slack huddle", "a quiet cubicle", "somewhere nearby"]`.
- **Zero Persistent PII:** Never store raw IPs in SQLite or logs. Rate limiting hashes `CF-Connecting-IP` with an ephemeral in-memory per-instance salt (`SHA-256`) held strictly in DO RAM and evicted automatically on window expiry/hibernation.

---

## 4. WebSocket & HTTP Fallback Protocol (`src/types/protocol.ts`)

### Endpoints
- `GET /ws` — WebSocket upgrade (primary real-time channel)
- `GET /api/state` — Returns initial `init` JSON snapshot (for corporate firewalls blocking WSS or initial hydration)
- `POST /api/press` — HTTP fallback for `{ culprit: CulpritId | null }`
- `POST /api/sent` — HTTP fallback for `{ culprit: CulpritId | null; spice: SpiceLevel }`

### Shared TypeScript Contracts

```ts
export type SpiceLevel = 1 | 2 | 3 | 4;

export type CulpritId =
  | 'general'
  | 'pointless-meeting'
  | 'micromanager'
  | 'meaningless-work'
  | 'were-a-family'
  | 'no-raise'
  | 'office-politics'
  | 'rto-mandate'
  | 'reorg-layoffs';

export interface TickerEvent {
  id: string;
  kind: 'press' | 'sent';
  location: string;
  culprit: CulpritId | null;
  spice?: SpiceLevel;
  ts: number; // Unix ms
}

export type ServerMessage =
  | {
      type: 'init';
      wantToQuit24h: number;
      actuallySentAllTime: number;
      activeUsers: number | null; // Enforced server-side: null when < 15
      lastSignalAt: number | null;
      recentEvents: TickerEvent[];
    }
  | {
      type: 'event';
      event: TickerEvent;
      wantToQuit24h: number;
      actuallySentAllTime: number;
      activeUsers: number | null;
      lastSignalAt: number;
    }
  | {
      type: 'presence';
      activeUsers: number | null;
      wantToQuit24h: number;
    };

export type ClientMessage =
  | { type: 'press'; culprit: CulpritId | null }
  | { type: 'sent'; culprit: CulpritId | null; spice: SpiceLevel }
  | { type: 'ping' };
```

---

## 5. Rate-Limiting & Viral Spike Guardrails

| Guardrail | Rule |
| :--- | :--- |
| **Origin Check** | Verify `Origin` matches configured `SITE_URL` (or `localhost` / `127.0.0.1` in dev) on `/ws` and `POST /api/*`. |
| **Payload Validation** | Reject frames/bodies `> 256 bytes`; validate `culprit` and `spice` against strict allowlists. |
| **Global Press Throttle** | Local mashing is 100% unrestricted. Global increment + broadcast capped at **1 per 60s per WebSocket attachment** AND **max 5 per 10 min per `ipHash`** (accommodates shared office NATs while blocking script spam). Silent drop (no ugly error UI). |
| **"Actually Sent It" Throttle** | Client `localStorage.hasSentEmail` + 1.5s hold + server limit **1 per WS session** AND **max 2 per 24h per `ipHash`**. |
| **Presence Masking** | `const activeUsers = sockets.length >= 3 ? sockets.length : null;` computed strictly on the server (`PRESENCE_THRESHOLD = 3`). |
| **Viral Spike Coalescing** | When global presses exceed **10/sec**, batch `presence`/`wantToQuit24h` broadcasts on a **500ms tick** and sample live ticker events to max 3–4/sec so client DOMs stay locked at 60fps. |

---

## 6. Target Project Directory Structure

```text
the-quit-button/
├── docs/                                # Locked Stage 1 & V1 specs (this folder)
├── wrangler.jsonc                       # Cloudflare Workers + Static Assets + QuitHubDO SQLite migration
├── package.json                         # Vite, React 19, TypeScript, Tailwind CSS v4, Wrangler
├── index.html                           # Dark splash background, OG/Twitter tags
├── src/
│   ├── config.ts                        # SITE_URL ('thequitbutton.app'), PRESENCE_THRESHOLD (15), cooldowns
│   ├── types/
│   │   └── protocol.ts                  # Shared WS/HTTP types, CulpritId, SpiceLevel
│   ├── data/
│   │   ├── culprits.ts                  # 8 culprit tags metadata + labels
│   │   └── templates.ts                 # 36 bespoke hand-written resignation templates
│   ├── lib/
│   │   ├── sound.ts                     # Web Audio API synthesizer
│   │   ├── storage.ts                   # localStorage state + repeat-visit escalation copy
│   │   ├── realtime.ts                  # WS client w/ auto-reconnect + HTTP fallback
│   │   └── shareCard.ts                 # Native 1080×1350 HTML5 Canvas renderer + Web Share/Download
│   ├── components/
│   │   ├── TopUtilityBar.tsx            # Metadata strip + SFX mute toggle (+ optional Dark/Light switch)
│   │   ├── OfficeWallClock.tsx          # Collision-free 4:47 analog wall clock w/ ticking second hand
│   │   ├── OverheadDeskStage.tsx        # Locked Scene 1 (460:420 Next to Keyboard SVG + Button C + Desk Pill)
│   │   ├── EditorialTelemetry.tsx       # Unboxed 2-counter irony + presence dot + 3-line event log
│   │   ├── CulpritConsole.tsx           # Under-desk 8 hairline culprit chips
│   │   ├── RepeatCallout.tsx            # Dynamic localStorage escalation callout
│   │   ├── ResignationDrawer.tsx        # Peekable bottom sheet -> full dark Hardware C drawer
│   │   ├── SpiceDial.tsx                # 4-level color-coded spice selector
│   │   └── HoldConfirmButton.tsx        # 1.5s hold-to-confirm "I ACTUALLY SENT IT" switch
│   ├── App.tsx
│   └── main.tsx
└── worker/
    ├── index.ts                         # Worker entry (Static Assets + /ws + /api/* routing)
    └── quitHub.ts                       # QuitHubDO (WebSocket Hibernation, SQLite buckets, rate limit)
```
