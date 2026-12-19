# 06 — Network & Bandwidth Design Specification

> **Parent Index:** [README.md](./README.md)  
> **Related Spec:** [04-architecture-and-backend-spec.md](./04-architecture-and-backend-spec.md)  
> **Implementation:** [src/config.ts](../src/config.ts), [src/types/protocol.ts](../src/types/protocol.ts), [src/lib/realtime.ts](../src/lib/realtime.ts), [worker/index.ts](../worker/index.ts), [worker/hubState.ts](../worker/hubState.ts), [worker/quitHub.ts](../worker/quitHub.ts)

---

## 1. Overview & Design Goals

**The Quit Button** is a high-interaction, single-room global app where visitors frequently slam the button 10–60+ times in a single session and select a reason to quit. Naive push-per-event architectures scale at $O(N^2)$ broadcast fan-out during traffic spikes and waste bandwidth on verbose JSON, redundant HTTP bootstraps, and idle background tabs.

This network design bounds DO egress, client uplink, SQLite writes, and cold-load JS:

1. **Zero per-click network spam:** 50 clicks + 1 reason selection sends **1–2 client frames (~20–35 bytes total)** instead of per-click or per-milestone bursts.
2. **Adaptive dirty-only broadcasts:** Eliminates $O(N^2)$ push-per-event fan-out by coalescing all presses, enrichments, and presence updates into a single dirty-only delta tick per adaptive interval (`500 ms`–`5,000 ms`).
3. **Compact v2 wire protocol:** ~10–15× smaller `init` and broadcast frames via integer enums, short base36 IDs, delta field omission, and 1-byte edge heartbeats.
4. **Edge-shielded HTTP fallback:** Corporate-firewall HTTP polling is capped to at most 1 DO fetch per 3 seconds per Cloudflare PoP via `caches.default`.
5. **Lifecycle-aware client & lazy bundles:** WS-first boot (no eager `/api/state`), `visibilitychange` background disconnect, `sendBeacon` exit flush, and on-demand modal/template/canvas chunks.

```mermaid
flowchart LR
    Client["Browser / Mobile SPA\n(Lazy Chunks + Option A Buffer\n+ 15s Hidden Auto-Pause)"]
    Edge["Cloudflare Worker Edge\n(Static Assets + 3s Cache API for /api/state)"]
    DO["QuitHubDO Singleton\n(RAM HubEngine + 4k LRU Actor Map\n+ Adaptive 0.5–5s Dirty Tick Alarm)"]
    SQL["DO SQLite\n(Batched transactionSync Flushes)"]

    Client -->|"WSS /ws (1B 'p' ping, ~20B press, ~55-95B delta ticks)"| Edge
    Client -.->|"Fallback only if WS >1.2s / blocked + sendBeacon on pagehide"| Edge
    Edge -->|"WS / POST /api/press & /api/enrich"| DO
    Edge -.->|"GET /api/state (max 1 req / 3s / PoP)"| DO
    DO -->|"Flush dirty buckets + recent_events on alarm"| SQL
```

---

## 2. Why Redesigned Hibernating WebSockets Beat Pure Polling

- **Exact live presence (`activeUsers`):** `ctx.getWebSockets().length` tracks live users with zero extra client requests or writes.
- **Zero idle bandwidth:** Dirty-only ticks send **0 bytes** when nobody interacts; 1-byte `'p'` heartbeats every `50s` are answered at the edge via `WebSocketRequestResponsePair('p', 'p')` without waking the Durable Object from hibernation.
- **Lower framing overhead:** A compact WS delta tick (~15–95 bytes) avoids per-poll HTTP/2 request/response headers (~300+ bytes each).
- **Safe corporate-firewall fallback:** Clients that cannot open WSS fall back after `1,200 ms` to edge-cached `GET /api/state` (`30s` poll interval) and `POST /api/press` / `POST /api/enrich`.

---

## 3. Compact Wire Protocol (v2)

Defined in [src/types/protocol.ts](../src/types/protocol.ts). UI components continue to consume rich domain types (`TickerEvent`, `CulpritTally`, `InitStatePayload`); the wire codec sits at the transport boundary.

### 3.1 Integer Enums

| Index | `SpecificCulpritId` | Index | `SignalMilestone` |
| ---: | :--- | ---: | :--- |
| `-1` | `null` / none | `0` | `null` / none |
| `0` | `pointless-meeting` | `1` | `desk-shattered` (10×) |
| `1` | `micromanager` | `2` | `button-broken` (40×) |
| `2` | `meaningless-work` | | |
| `3` | `were-a-family` | | |
| `4` | `no-raise` | | |
| `5` | `office-politics` | | |
| `6` | `rto-mandate` | | |
| `7` | `reorg-layoffs` | | |

### 3.2 Compact Event Tuple (`WireEvent`)

```ts
type WireEvent =
  | [id: string, location: string, culpritIdx: number, milestoneIdx: number]
  | [id: string, location: string, culpritIdx: number, milestoneIdx: number, ageSec: number];
```

- **`id`:** Short monotonic base36 string (`"1"`, `"k9"`, `"1a2b"`, 1–5 bytes) persisted via `meta.event_seq` instead of 36-byte UUIDs.
- **`kind`:** Omitted (always `'press'`).
- **`ageSec`:** Included on `init` (integer seconds since event) and omitted on live ticks (client stamps `Date.now()`).

### 3.3 Server → Client Frames

| Frame | Format | Notes | Typical Size |
| :--- | :--- | :--- | ---: |
| **Init** (`t: 'i'`) | `{"t":"i","q":137,"a":412,"u":4,"l":12,"e":[...],"c":[0,1,0,0,0,3,0,1]}` | Max `RECENT_EVENTS_WIRE_LIMIT = 6` events; omits `a` when 0, `u` when `< 3` (`PRESENCE_THRESHOLD`), and `l`/`c` when null/all-zero. | **~215–260 B** *(down from 3,763 B)* |
| **Delta Tick** (`t: 'd'`) | `{"t":"d","q"?:n,"a"?:n,"u"?:n\|null,"l"?:n,"e"?:[...],"c"?:[...]}` | **Strictly dirty-only:** unchanged fields are omitted. Presence-only tick is `{"t":"d","u":4}` (15 B); dropping below `3` sends `{"t":"d","u":null}`. | **15–105 B** *(down from 450–620 B)* |
| **Pong** | `p` | Raw 1-byte string via DO WebSocket Auto-Response (zero DO wake). | **1 B** *(down from 15 B)* |

### 3.4 Client → Server Frames

| Frame | Format | Notes | Size |
| :--- | :--- | :--- | ---: |
| **Press** (`t: 'p'`) | `{"t":"p","c"?:0..7,"m"?:1\|2,"n"?:2..200}` | Supports optional `culprit` (`c`), `milestone` (`m`), and batched raw press count (`n`, omitted when `1`) atomically for Option A summary flushes. | **9–29 B** |
| **Enrich** (`t: 'e'`) | `{"t":"e","c"?:0..7,"m"?:1\|2,"n"?:1..200}` | Sent when a user picks/changes a reason, hits a higher milestone, or flushes follow-up raw hits (`n`) *after* initial press flushed. Hits-only frames never touch `recent_events` or `last_signal_at`. | **12–29 B** |
| **Ping** | `p` | Raw 1-byte string every `50s`. | **1 B** |

> **Backward Compatibility:** Both `/ws` and `POST /api/*` continue accepting legacy `{ type: 'press' | 'enrich' | 'ping', culprit, milestone }` frames, and `RealtimeClient` decodes legacy `init` / `event` / `presence` / `pong` frames so live tabs never break across deployments.

---

## 4. Client Lifecycle & Option A Deferred Flush

Implemented in [src/lib/realtime.ts](../src/lib/realtime.ts) and wired in [src/App.tsx](../src/App.tsx).

### 4.1 Bootstrap & Transport Selection
- **WS-first boot:** `RealtimeClient.start()` opens `/ws` immediately and does **not** issue an eager `GET /api/state`.
- **Delayed HTTP fallback:** A `1,200 ms` guard timer (`HTTP_FALLBACK_DELAY_MS`) triggers `GET /api/state` only if `/ws` fails or has not opened yet.
- **Fallback polling:** When running on HTTP transport, polls `GET /api/state` every `30,000 ms` (`HTTP_POLL_MS`), stopping immediately once WS connects.

### 4.2 Option A — Deferred Single Summary Frame

Local UI feedback (`optimisticQuitDelta = +1`, audio, desk shatter physics) remains 0ms instant, while network uplink is coalesced:

1. **Click 1 (`queuePress`):** Buffers `{ culprit, milestone }` locally and starts a **`3,500 ms`** inactivity timer (`PRESS_IDLE_FLUSH_MS`). No packet is sent yet. While `pendingPress` is buffered, inbound server ticks do **not** clear `optimisticQuitDelta`.
2. **Clicks 2..9 (`recordClickActivity`):** Resets the inactivity timer on each click so continuous mashing sends **0 packets**.
3. **Click 10 (`desk-shattered` + `ReasonModal`):** Upgrades buffered `milestone` to `'desk-shattered'` and extends the idle timer to **`6,000 ms`** (`PRESS_MODAL_IDLE_FLUSH_MS`) while `ReasonModal` is open.
4. **Flush triggers for buffered `press`:**
   - **Reason selected (`queueCulprit`):** Flushes **immediately** as 1 single 21-byte frame `{"t":"p","c":0,"m":1}` (combining press + culprit + milestone).
   - **Pause / modal dismissed:** Flushes once when the idle timer expires.
   - **Drawer opened (`onOpenDrawer`):** Calls `flushPending()` so telemetry updates promptly.
   - **Tab hidden / closed (`visibilitychange: hidden` or `pagehide`):** Flushes synchronously over WS if open, or via `navigator.sendBeacon('/api/press', blob)` (falling back to `fetch(..., { keepalive: true })`) so even a 1-click quick leaver is counted.
5. **Post-flush follow-ups (debounced `enrich`):**
   - **Click 40 (`button-broken`):** If the initial `press` already flushed (e.g., user picked a reason at 10× and kept slamming to 40×), queues `{"t":"e","m":2}` (~15 B) with a `2,000 ms` debounce (`ENRICH_MILESTONE_DEBOUNCE_MS`). If initial `press` had not flushed yet, `m: 2` folds into that single `press` frame.
   - **Culprit chip toggle:** Debounced by `400 ms` (`ENRICH_CULPRIT_DEBOUNCE_MS`); rapid toggling sends only the final selection.
   - **No-op suppression:** Skips duplicate culprits or lower/equal milestones (`desk-shattered` never downgrades `button-broken`).

**Net client uplink for 50 clicks + 1 reason:**
- **1 frame (21 B)** if reason is chosen before clicking or after slamming to 40×.
- **2 frames (~36 B total)** if reason is chosen at 10× and the user continues to 40×.

### 4.3 Heartbeat & Hidden-Tab Auto-Pause
- **Heartbeat:** Sends 1-byte `'p'` every **`50,000 ms`** (`WS_HEARTBEAT_MS`); closes zombie sockets with code `4000` if no server frame arrives within **`8,000 ms`** (`WS_PONG_TIMEOUT_MS`).
- **Hidden tabs (`visibilitychange`):** Immediately flushes any buffered press/enrich when `hidden`. If the tab remains hidden for **`15,000 ms`** (`HIDDEN_DISCONNECT_MS`), cleanly closes the WebSocket (`1000`, `'Tab hidden'`) and pauses HTTP polling. Reconnects immediately when the tab becomes `visible` again.

---

## 5. Server Broadcast, Caching & Persistence (`QuitHubDO`)

Implemented in [worker/hubState.ts](../worker/hubState.ts), [worker/quitHub.ts](../worker/quitHub.ts), and [worker/index.ts](../worker/index.ts).

### 5.1 Unified Adaptive Dirty-Only Broadcast Tick
- **Zero direct broadcasts:** `recordPress`, `recordEnrich`, `/ws` upgrade, `webSocketClose`, and `webSocketError` never call `ws.send()` directly to other clients. Every mutation updates RAM state and schedules a single Durable Object `alarm()`.
- **Adaptive cadence (`getAdaptiveTickMs`):**

| Active Sockets | Tick Interval | Max Ticks / Min |
| :--- | ---: | ---: |
| `≤ 10` | `500 ms` | 120 (only when dirty) |
| `11 – 50` | `1,500 ms` | 40 |
| `51 – 250` | `3,000 ms` | 20 |
| `251 – 1,000` | `4,000 ms` | 15 |
| `> 1,000` | `5,000 ms` | 12 |

- **Sole-socket baseline sync:** When the first connected socket upgrades (`activeUsers === 1`), `syncBroadcastBaseline` aligns the broadcast snapshot with the `init` frame just sent so no redundant tick fires 500ms later. Similarly, `hydrate()` seeds the broadcast baseline from SQLite so post-hibernation presence ticks omit unchanged `q`/`l`/`c`.
- **Event prioritization:** Each tick emits at most `MAX_TICK_EVENTS = 3` highlight events from `pendingTickEvents`, ranked by `button-broken` > `desk-shattered` > has `culprit` > newest timestamp, then ordered newest-first.
- **No-op cancellation:** If presence bounces (`10 → 11 → 10`) before the alarm fires, `buildTickDelta` returns `null` and **0 bytes** are sent.
- **Slower `a`-only coalescing:** When *only* `allTimePresses` (`a`) changed from follow-up raw hits (no `q`, `c`, `m`, `e`, `l`, or `u` change), `scheduleTick(now, false)` uses `ALL_TIME_ONLY_TICK_MS = 10,000 ms` — any concurrent urgent event pulls the alarm earlier and bundles `tick.a` for free.

### 5.2 RAM-First Counters & Batched SQLite Persistence
- On DO wake/boot (`blockConcurrencyWhile`), `HubEngine.hydrate()` loads the active 24h `press_buckets` (≤ 288 rows), `culprit_buckets` (≤ 288 × 8), `recent_events` (top 8), `meta.last_signal_at`, and `meta.event_seq` into RAM once.
- Reads (`wantToQuit24h`, `culpritTotals[8]`, `getWireInit`) execute in $O(1)$ RAM with zero SQLite queries. Expired buckets are evicted automatically when `Math.floor(now / BUCKET_MS)` advances.
- Mutations record dirty bucket keys in RAM and flush them in a single `ctx.storage.transactionSync(...)` on each `alarm()` tick (reducing 25–1,000 burst writes per bucket to 1 SQLite upsert per tick).

### 5.3 Decoupled Actor Enrichment (Spike- & Hibernation-Safe)
- Earlier designs looked up an actor's press only inside the 20-row `recent_events` table, silently dropping reason votes when > 6–10 presses/sec flushed the table before `ReasonModal` finished arming.
- `HubEngine` now tracks active actors in a bounded LRU map `actorSignals` (`ACTOR_SIGNALS_MAX = 4,000`, `SIGNAL_MERGE_WINDOW_MS = 15 min`), decoupled from the 8-row ticker table.
- For WebSocket clients, `{ lastEventId, lastCulprit, lastCulpritBucketId, lastMilestone, lastPressAt }` is mirrored on `ws.serializeAttachment(attachment)`, so enrichments survive DO hibernation even if RAM is cleared.

### 5.4 Edge-Cached HTTP Fallback (`worker/index.ts`)
- `GET /api/state` uses Cloudflare's `caches.default` keyed by canonical `/api/state` URL with `Cache-Control: public, max-age=0, s-maxage=3` (`API_STATE_EDGE_CACHE_SECONDS = 3`).
- `POST /api/press` and `POST /api/enrich` return compact `{ ok, accepted, e: WireEvent | null, s: WireInitMessage }` (~240–260 B instead of ~4 KB).

---

## 6. Frontend Static Bundle Splitting

Implemented in [src/App.tsx](../src/App.tsx), [src/components/ResignationDrawer.tsx](../src/components/ResignationDrawer.tsx), and [src/components/EnvelopeRevealOverlay.tsx](../src/components/EnvelopeRevealOverlay.tsx).

- Non-initial UI and heavy modules are excluded from the cold-load entry bundle via `React.lazy` + `Suspense` and dynamic `import()` (with `renderLetter` moved inside the lazy drawer/overlay boundary):
  - `ResignationDrawer` (mounts on first press) + `templates.ts` (36 resignation templates)
  - `shareCard.ts` (1080×1350 Canvas PNG renderer; dynamically imported only when opening the 4:5 Share Card modal or 60× Check-In)
  - `ReasonModal` (prefetched at hit 8, mounts at hit 10)
  - `EnvelopeRevealOverlay` (prefetched at hit 37, mounts at hit 40)
  - `CheckInModal` (prefetched 3 hits before 60× / 100× Smash)

| Asset | Before (Brotli) | After (Brotli) | Loaded When |
| :--- | ---: | ---: | :--- |
| Entry `index-*.js` | 97.9 KB | **85.9 KB** (−12.0 KB / −56.3 KB raw) | Cold page load |
| `index-*.css` + `index.html` | 10.6 KB | 10.6 KB | Cold page load |
| `ResignationDrawer` + `templates` | *(in entry)* | 3.9 KB + 4.7 KB | First press (`fired`) |
| `ReasonModal` | *(in entry)* | 2.0 KB | Hit 8–10 |
| `EnvelopeRevealOverlay` | *(in entry)* | 2.6 KB | Hit 37–40 |
| `shareCard` + `CheckInModal` | *(in entry)* | 3.0 KB + 2.4 KB | 4:5 Card click or Hit 57–60 |

---

## 7. Traffic Budget & Scaling Projections

Scenario: Every concurrent user loads the page, clicks 50 times, and selects a reason over 60 seconds.

| Concurrent Users ($N$) | Previous DO Egress (Press-Capped) | Previous DO Egress (Unthrottled Enrich) | **New Architecture DO Egress** | **Reduction Factor** |
| ---: | ---: | ---: | ---: | ---: |
| **10** | 0.11 MB | 0.29 MB | **0.017 MB** (1.7 KB/user) | **6× – 17×** |
| **100** | 7.61 MB | 26.21 MB | **0.17 MB** (1.7 KB/user) | **44× – 151×** |
| **500** | 153.4 MB | 618.4 MB | **0.68 MB** (1.3 KB/user) | **225× – 906×** |
| **1,000** | 197.3 MB | 2,057 MB | **1.36 MB** (1.3 KB/user) | **145× – 1,507×** |
| **5,000** | 986.7 MB | 47,487 MB | **5.70 MB** (1.1 KB/user) | **173× – 8,331×** |

---

## 8. Configuration Constants Reference ([src/config.ts](../src/config.ts))

| Constant | Value | Purpose |
| :--- | :--- | :--- |
| `RECENT_EVENTS_STORED_LIMIT` | `8` | Max events kept in DO RAM & SQLite `recent_events` |
| `RECENT_EVENTS_WIRE_LIMIT` | `6` | Max events sent in compact `init` (`t: 'i'`) |
| `MAX_TICK_EVENTS` | `3` | Max prioritized highlight events per delta tick (`t: 'd'`) |
| `ACTOR_SIGNALS_MAX` | `4_000` | Bounded LRU capacity for decoupled actor enrichment |
| `SIGNAL_MERGE_WINDOW_MS` | `15 min` | Window during which `enrich` updates an actor's prior press |
| `API_STATE_EDGE_CACHE_SECONDS` | `3` | Edge cache `s-maxage` TTL for `GET /api/state` |
| `WS_HEARTBEAT_MS` / `WS_PONG_TIMEOUT_MS` | `50s` / `8s` | 1-byte `'p'` keepalive interval and zombie socket timeout |
| `HTTP_FALLBACK_DELAY_MS` / `HTTP_POLL_MS` | `1.2s` / `30s` | Delayed HTTP snapshot guard and fallback poll interval |
| `HIDDEN_DISCONNECT_MS` | `15s` | Background-tab delay before closing WS cleanly |
| `PRESS_IDLE_FLUSH_MS` / `PRESS_MODAL_IDLE_FLUSH_MS` | `3.5s` / `6s` | Option A deferred press idle timers (normal / `ReasonModal` open) |
| `HITS_IDLE_FLUSH_MS` / `IN_FLIGHT_HITS_TIMEOUT_MS` | `6s` / `12s` | Idle flush for post-flush hits-only batches and optimistic reconciliation safety timeout |
| `ALL_TIME_ONLY_TICK_MS` | `10s` | Slower coalescing alarm interval when only `allTimePresses` changed |
| `MAX_HITS_PER_FRAME` / `HITS_IP_MAX_IN_WINDOW` | `200` / `500` per `10 min` | Max batched raw hits per frame and per-`ipHash` sliding window budget |
| `ENRICH_MILESTONE_DEBOUNCE_MS` / `ENRICH_CULPRIT_DEBOUNCE_MS` | `2s` / `400ms` | Post-flush debounce timers for Click 40 milestone and reason toggles |
| `PRESS_SOCKET_COOLDOWN_MS` | `60s` | Server-enforced 1 global press per 60s per socket |
| `PRESS_IP_MAX_IN_WINDOW` / `ENRICH_IP_MAX_IN_WINDOW` | `5` / `10` per `10 min` | Per-`ipHash` sliding window rate limits |
| `MAX_PAYLOAD_BYTES` | `256` | Maximum inbound WS frame or HTTP POST body size |
