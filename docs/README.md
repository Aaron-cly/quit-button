# The Quit Button — V1 Specification Docs

> **Status:** Stage 1 Visuals & V1 Engineering Spec **LOCKED**  
> **Target Build:** Weekend MVP (Zero-PII, Single-Vendor Cloudflare Edge Deployment)  
> **Locked Cockpit Visual:** Button C (Hardware Minimal) × `1in8b.life`-inspired Editorial Layout × Collision-Free `4:47` Wall Clock × **Scene 1: Next to Keyboard (Overhead Office Desk)**

---

## Documentation Index

| Document | Scope |
| :--- | :--- |
| [01-product-and-ux-spec.md](./01-product-and-ux-spec.md) | Product goals, interaction state machine, UX choreography, Web Audio API synthesis, `localStorage` repeat-visit escalation, launch playbook, and V1.1 backlog |
| [02-visual-and-ui-design-spec.md](./02-visual-and-ui-design-spec.md) | Locked Stage 1 visual system: editorial layout, `4:47` analog wall clock, **Next to Keyboard (Overhead Desk)** SVG stage, Button C geometry, Dark/Light tokens, Views 2 & 3 |
| [03-resignation-templates-spec.md](./03-resignation-templates-spec.md) | 36-template matrix (`8 culprit tags + general × 4 spice levels`), structured inline fields, word-count guardrails, output actions, and 4:5 Share Card layout |
| [04-architecture-and-backend-spec.md](./04-architecture-and-backend-spec.md) | Cloudflare Workers + `QuitHubDO` Durable Object (WebSocket Hibernation, SQLite 5-min rolling buckets, 20-event ring buffer), WS + HTTP fallback protocol, rate limits, directory layout |
| [05-implementation-checklist.md](./05-implementation-checklist.md) | Day 1 & Day 2 build plan, verification matrix, and pre-launch checklist |
| [06-network-design.md](./06-network-design.md) | Compact v2 wire protocol, Option A deferred client flush, adaptive dirty-only broadcast ticks, RAM-first DO + batched SQLite writes, 3s edge cache, hidden-tab auto-pause, and bundle splitting |
| [reference/cockpit_locked_next_to_keyboard.html](./reference/cockpit_locked_next_to_keyboard.html) | Standalone interactive HTML/CSS/SVG visual reference matching the locked Stage 1 cockpit design |

---

## Locked Decisions at a Glance

| Decision Area | Locked V1 Choice |
| :--- | :--- |
| **Brand & Domain** | `The Quit Button`; single configurable `SITE_URL` constant (placeholder: `thequitbutton.app`) across Share Cards, OG metadata, and footers |
| **Editorial Cockpit Layout** | Inspired by `1in8b.life`: serif display headline (`The Quit Button`) paired with a collision-free ticking `4:47` analog office wall clock, clean sans lede, unboxed two-counter irony, quiet live signal log, and hairline culprit chips below the desk |
| **Hero Button & Office Setting** | **Button C** (matte-graphite circular socket, vermilion abort button, frosted crystal 3D flip-up acrylic guard) seated **directly on Scene 1 — Next to Keyboard (Overhead Desk)** (`460:420` stitched office desk mat beside a mechanical keyboard with red `ESC`, wireless mouse, monitor stand + bezel sticky note, steaming ceramic coffee mug on cork coaster, sticky note + pen, spiral notepad, and desk succulent — no boxy outer card) |
| **Color Surfaces** | **Dark (Overtime)** `#0D1316` slate + walnut desk (default) and **Light (Daylight)** `#EBF0ED` sage-paper + warm oak desk |
| **Button & Drawer Flow** | Two-stage arm & launch + peekable bottom sheet (`DISARMED` → `ARMED` → `FIRED` → `DRAWER_EXPANDED` → `EJECTION_CONFIRMED`) |
| **Counters & Cold-Start** | Rolling 24h (`Want to quit in the last 24h`, 288 × 5-min buckets) + All-Time (`Actually sent the email`); live user count masked server-side until **15+ live connections**; persisted **20-event real Event Log** |
| **Resignation Engine** | **8 culprit tags + default (`general`) × 4 Spice Levels = 36 bespoke hand-written templates** (35–95 words each), structured inline fields only |
| **Outputs & Share Card** | `Copy Text`, `Open in Email (mailto:)`, native client-side HTML5 Canvas **4:5 Share Card (`1080×1350px`)**, and **Hold 1.5s** `"I ACTUALLY SENT IT"` confirmation (1 per device) |
| **Audio & Haptics** | Sound ON by default with `SFX: ON / MUTED` toggle; 100% zero-asset **Web Audio API synthesis** + desk jostle + button shake + `navigator.vibrate` |
| **Backend & Hosting** | **Cloudflare Workers** (Static Assets + **Durable Objects** with WebSocket Hibernation & SQLite storage + free `request.cf.city` geolocation) + HTTP corporate-firewall fallbacks |
| **30-Day Email Check-In** | Deferred to V1.1 to keep V1 100% zero-PII |
