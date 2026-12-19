# 03 — Resignation Letter Engine & 4:5 Share Card Spec

> **Parent Index:** [README.md](./README.md)

---

## 1. 36-Template Matrix Architecture

The letter generator is **100% deterministic, zero-LLM, and instant (0ms latency)**. Every combination of culprit tag and spice level maps to a bespoke hand-written letter.

- **4 Spice Levels (`SpiceLevel = 1 | 2 | 3 | 4`):**
  1. `1` — **HR-Safe** (`#38bdf8` Sky): Clean, professional, bridge-intact, genuinely sendable.
  2. `2` — **Ice Cold** (`#67e8f9` Ice Cyan): 2–3 terse sentences, zero fake gratitude.
  3. `3` — **Corporate Passive-Aggressive** (`#f59e0b` Amber): Fluent corporate buzzwords, devastatingly polite.
  4. `4` — **Fantasy / Unhinged** (`#ff3b30` Vermilion): Pure catharsis engineered for group-chat screenshots.

- **9 Culprit Keys (`8 tags + general`):**
  1. `general` *(no tag selected)*
  2. `pointless-meeting` — `Pointless meeting`
  3. `micromanager` — `Micromanager`
  4. `meaningless-work` — `Meaningless work`
  5. `were-a-family` — `"We're a family"`
  6. `no-raise` — `No raise`
  7. `office-politics` — `Office politics`
  8. `rto-mandate` — `RTO mandate`
  9. `reorg-layoffs` — `Reorg / Layoffs`

**Total Matrix:** `9 × 4 = 36` hand-crafted templates in `src/data/templates.ts`.

---

## 2. Structured Inline Fields (No Freeform Body Editor)

Structured fields keep the email layout crisp and guarantee deterministic fitting inside the `1080×1350px` 4:5 Share Card across all 36 templates:

| Field | Key | Default / Auto Value | Max Length | Behavior |
| :--- | :--- | :--- | :--- | :--- |
| Boss's Name | `bossName` | `"Alex"` | 32 chars | Syncs live across all spice/tag switches; saved to `localStorage` |
| Your Name | `yourName` | `"Jordan"` | 32 chars | Syncs live across all spice/tag switches; saved to `localStorage` |
| Last Day | `lastDay` | Auto-computed **Today + 14 days** (formatted e.g. `"May 1, 2026"`) | 28 chars | Editable text field; saved to `localStorage` |
| Custom Reason *(optional expandable)* | `customReason` | `""` (uses template's `defaultReason`) | 90 chars | When non-empty, cleanly replaces `{reasonClause}` in the active template |

---

## 3. Data Schema (`src/data/templates.ts`)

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

export interface LetterTemplate {
  spice: SpiceLevel;
  culprit: CulpritId;
  subject: string;       // Supports {bossName}, {yourName}, {lastDay}
  body: string;          // Supports {bossName}, {yourName}, {lastDay}, {reasonClause}
  defaultReason: string; // Inserted into {reasonClause} when customReason is empty
}
```

### Content Guardrails
- **Word Budget:** **35–95 words** per template (2–4 short paragraphs max) so every letter reads with sharp comedic timing and fits cleanly on the `1080×1350` Canvas card without truncation.
- **No Recycled Clichés:** Each of the 8 culprit tags must carry distinct humor rooted in that specific workplace trigger (e.g., *Friday pizza* for `"We're a family"`, *pre-meeting for the alignment sync* for `Pointless meeting`, *commuting 55 minutes for Zoom calls* for `RTO mandate`).

### Reference Calibration Samples (`pointless-meeting`)
- **Level 1 (HR-Safe):**
  - *Subject:* `Resignation – {yourName}`
  - *Body:* `Hi {bossName}, Please accept this email as formal notice of my resignation, effective {lastDay}. {reasonClause} I will document my projects asynchronously to ensure a smooth handoff. Best regards, {yourName}`
- **Level 2 (Ice Cold):**
  - *Subject:* `Notice of Resignation`
  - *Body:* `{bossName}, I am resigning from my role. My last day is {lastDay}. {reasonClause} Please send offboarding instructions asynchronously—this does not require a sync. — {yourName}`
- **Level 3 (Passive-Aggressive):**
  - *Subject:* `Aligning on my personal bandwidth moving forward`
  - *Body:* `Hi {bossName}, Following our latest alignment pre-meeting for next week's brainstorm sync, I've decided to sunset my tenure here effective {lastDay}. {reasonClause} Wishing the team continued synergy! Warmly, {yourName}`
- **Level 4 (Unhinged):**
  - *Subject:* `Declined: Employment (Recurring)`
  - *Body:* `{bossName}, If I sit through one more 45-minute Zoom where someone shares their screen just to read a bullet list out loud, I will ascend to another plane of existence. My last day is {lastDay}. {reasonClause} Please remove me from the pre-meeting for the alignment sync. — {yourName}`

---

## 4. Output Actions & "I Actually Sent It" Flow

1. **`COPY TEXT`:** Writes `Subject: ${subject}\n\n${body}` via `navigator.clipboard.writeText`, plays high detent click (`920 Hz`), flips label to `COPIED ✓` for 1.6–2.0s.
2. **`OPEN EMAIL`:** Direct `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` link.
3. **`4:5 CARD ↗`:** Renders the offscreen HTML5 Canvas PNG (`1080×1350px`):
   - If mobile Web Share Level 2 supports files (`navigator.canShare({ files: [pngFile] })`): opens native OS Share Sheet.
   - Otherwise: opens preview modal or downloads `the-quit-button-level-${spice}.png`.
4. **`HOLD 1.5s · I ACTUALLY SENT IT`:**
   - Guarded full-width emerald switch below the primary export buttons.
   - Requires continuous hold (`1500ms`) via `pointerdown` (cancels on `pointerup`, `pointerleave`, `pointercancel`) or keyboard `Space` / `Enter` hold.
   - On completion:
     - Dispatches `{ type: "sent", culprit, spice }` over WS (or `POST /api/sent`).
     - Sets `localStorage.hasSentEmail = true` and locks switch into `✓ DEPARTURE LOGGED`.
     - Reveals emerald drawer banner `✓ EJECTION CONFIRMED // GODSPEED. LOGGED TO GLOBAL BOARD.`
     - Plays confirmation chime + `vibrate([40, 40, 80])`.

---

## 5. 4:5 Hybrid Canvas Share Card Spec (`src/lib/shareCard.ts`)

Rendered purely via **HTML5 2D Canvas** (`1080×1350px`) after `await document.fonts.ready` to avoid `html-to-image` / Safari `foreignObject` defects.

| Region | Coordinates | Styling |
| :--- | :--- | :--- |
| **Outer Frame** | `0, 0, 1080, 1350` | Solid `#111214`; inset rounded border `24, 24, 1032, 1302`, `r=28`, `#2d3138` (`4px`) |
| **Top Header** | `y: 64..118` | Left: red dot (`#ff3b1f`, `r=11`) + bold mono `EJECTION NOTICE`. Right: bordered pill `LEVEL ${spice} // ${name}` tinted by Spice color |
| **Inner Email Card** | `64, 158, 952, 1024`, `r=22` | Crisp light-mode `#fafafa` body; `#f4f4f5` header strip (`h=206`) with `To:`, `From:`, bold `Subject:` + `#e4e4e7` divider |
| **Email Body** | `x: 112`, `y: 432+`, `maxW: 856` | `32px` system sans `#18181b`, line height `48px` (`28px` blank paragraph gap), deterministic word-wrap helper |
| **Culprit Stamp** *(optional)* | Bottom-left of email card | Dark pill `#18181b` with `#fafafa` bold mono `TRIGGER: [LABEL]` when a culprit is active |
| **Footer Telemetry** | `y: 1266` | Left: `1 OF [24H_COUNT] WHO WANTED TO QUIT TODAY` (`#8e929b`); Right: `SITE_URL` (`#f8fafc`, bold mono) |
