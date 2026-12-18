# 02 — Visual & UI Design Specification (Locked Stage 1)

> **Parent Index:** [README.md](./README.md)  
> **Interactive Reference Prototype:** [cockpit_locked_next_to_keyboard.html](./reference/cockpit_locked_next_to_keyboard.html)

---

## 1. Visual Direction Summary

The V1 visual system fuses three locked ingredients into a single coherent identity:
1. **Editorial Typography & Rhythm (inspired by `1in8b.life`):**
   - Display serif headline (`Georgia / Iowan Old Style / Palatino`), crisp system sans body copy, tabular monospace metadata (`font-variant-numeric: tabular-nums`), hairline dividers, unboxed two-counter irony, quiet border-left event log, and clean hairline culprit chips.
2. **Mounted Office Wall Atmosphere (Left Column):**
   - Subtle vertical office-wall gradient behind the editorial column so text stays razor-sharp, anchored by a **collision-free analog `4:47` office wall clock** mounted directly to the right of `<h1>` with a live ticking vermilion second hand.
3. **Button C Directly on Scene 1 — `Next to Keyboard (Overhead Desk)` (Right Column):**
   - **No plain outer UI card or synthesizer faceplate** around the button.
   - **Button C** (matte-graphite circular recessed socket, illuminated vermilion abort button, frosted crystal 3D flip-up acrylic safety cover) sits **physically on an illustrated overhead office desk mat** right below a mechanical office keyboard and wireless mouse, flanked by a steaming ceramic coffee mug, yellow sticky note + pen, spiral notepad, and potted desk succulent.

---

## 2. Color & Surface Tokens

Two surfaces are supported (Dark Overtime is the default; Light Daylight can be offered via a subtle toggle or `prefers-color-scheme`):

### Surface 1: Dark (Overtime Office) — Default
| Role | Token | Hex / Value |
| :--- | :--- | :--- |
| Page Canvas | `--paper` | `#0D1316` |
| Office Wall Gradient | `--wall-top` → `--wall-bottom` | `#10191E` → `#0B1115` |
| Under-Desk Band | `--desk-under` | `#090E11` |
| Surface Card / Chip | `--card` / `--card2` | `#141D21` / `#1A2428` |
| Primary / Secondary / Muted Ink | `--ink` / `--ink2` / `--ink3` | `#E1E9E6` / `#A3B2AF` / `#7E8E8A` |
| Hairline Rules | `--rule` / `--rule2` | `#263439` / `#1C272B` |
| Primary Accent (Quit Red) | `--accent` | `#FF3B1F` |
| Editorial Stamp (Teal) | `--stamp` | `#4CC0AF` |
| Ejection Confirmed (Green) | `--good` | `#5CC38B` |
| Repeat-Visit Callout (Amber) | `--warn` | `#E2B04C` |
| Walnut Desk Wood / Grain / Front Bevel | `--desk-wood` / `--desk-wood-grain` / `--desk-front` | `#28211C` / `#1E1814` / `#181310` |
| Stitched Desk Mat / Border | `--desk-mat` / `--desk-mat-border` | `#141E24` / `#2D404B` |
| Mechanical Keycaps / Modifiers | `--keycap` / `--keycap-mod` | `#283740` / `#1C272E` |
| Button C Matte Housing / Ring / Socket | `--hw-well` / `--hw-ring` / `--hw-socket` | `#121518` / `#2E353C` / `#07090B` |
| Desk Armed LED Spill | `--arm-spill` | `rgba(255, 59, 31, 0.34)` |

### Surface 2: Light (Daylight Office)
| Role | Token | Hex / Value |
| :--- | :--- | :--- |
| Page Canvas | `--paper` | `#EBF0ED` |
| Office Wall Gradient | `--wall-top` → `--wall-bottom` | `#F1F5F2` → `#E4ECE8` |
| Under-Desk Band | `--desk-under` | `#E1E8E4` |
| Surface Card / Chip | `--card` / `--card2` | `#F7FAF8` / `#EEF3F0` |
| Primary / Secondary / Muted Ink | `--ink` / `--ink2` / `--ink3` | `#13212A` / `#4A5A61` / `#5F6E72` |
| Hairline Rules | `--rule` / `--rule2` | `#C7D2CE` / `#D4DFDB` |
| Primary Accent (Quit Red) | `--accent` | `#D92B14` |
| Editorial Stamp (Teal) | `--stamp` | `#0F6E68` |
| Ejection Confirmed (Green) | `--good` | `#2B7A4E` |
| Warm Oak Desk Wood / Grain / Front Bevel | `--desk-wood` / `--desk-wood-grain` / `--desk-front` | `#D9C4A4` / `#C8B08E` / `#B89D7A` |
| Sage Felt Desk Mat / Border | `--desk-mat` / `--desk-mat-border` | `#DDE5E1` / `#B5C5BF` |
| Mechanical Keycaps / Modifiers | `--keycap` / `--keycap-mod` | `#F8FBF9` / `#DCE4E1` |
| Button C Matte Housing (stays dark graphite) | `--hw-well` / `--hw-ring` / `--hw-socket` | `#171A1E` / `#30363E` / `#0B0D0F` |
| Desk Armed LED Spill | `--arm-spill` | `rgba(217, 43, 20, 0.24)` |

---

## 3. Typography System

- **Display Serif (`--f-display`):** `Georgia, "Iowan Old Style", "Palatino Linotype", ui-serif, serif`
  - Hero Headline: `clamp(32px, 4.3vw, 50px)`, weight `700`, tracking `-0.03em`, line-height `0.95`. Word `"Quit"` styled in `var(--accent)` (non-italic).
  - Unboxed Counters: `text-3xl sm:text-4xl`, weight `600`, `font-variant-numeric: tabular-nums`.
- **Body Sans (`--f-body`):** `ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
  - Lede paragraph: `14px–16px`, `leading-relaxed`, `max-w-[33em]`, color `var(--ink2)`.
- **Instrument Mono (`--f-mono`):** `ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, Consolas, monospace`
  - Used for top utility strip, desk status pill, button legends (`QUIT`, `EJECT`, `GUARD`, `▲ LIFT`), presence status, culprit header, and View 2 / View 3 telemetry.
  - Minimum readable UI text size: `12px` (`text-xs`).

---

## 4. Component Geometry & Spatial Specs

### 4.1 Collision-Free Analog Office Wall Clock (`4:47 PM`)
- **Placement:** Mounted inside a `flex items-center justify-between gap-3` row right beside `<h1 id="hero-title">` with `shrink-0` so it **never overlaps the title** at any viewport width (360px–1440px).
- **Dimensions:** `56×56px` (`w-14 h-14`) on mobile, `64×64px` (`sm:w-16 sm:h-16`) on desktop (`viewBox="0 0 96 96"`).
- **Details:** Drop shadow, circular casing (`--clock-rim`), white/off-white dial (`--clock-face`), 12 hour markers (4 cardinal bars + 8 dots), static hour & minute hands set to `4:47`, and a vermilion red second hand ticking via `animation: clock-second-tick 60s steps(60) infinite` (paused under `prefers-reduced-motion`).

### 4.2 Scene 1: `Next to Keyboard (Overhead Desk)` Stage
- **Container (`#button-desk-stage`):** Full width of right column (`minmax(0, 1.06fr)` on desktop; full width on mobile), locked **`aspect-ratio: 460 / 420`**, `rounded-2xl`, `overflow-hidden`, `border` (`var(--rule)`).
- **Inline SVG Coordinate Map (`viewBox="0 0 460 420"`, zero raster images):**
  - **Desk Wood & Front Bevel:** Wood tabletop `y: 0..404` with subtle horizontal grain lines + beveled desk front edge `y: 400..420` (`--desk-front-hi` + `--desk-front`).
  - **Stitched Desk Mat:** `x: 14..446, y: 14..392`, `rx="14"`, inner dashed stitch border (`stroke-dasharray="4 4"`).
  - **Top Edge (`y: 0..36`):** Monitor base foot (`x: 150..290`) casting soft `--screen-glow`, plus tiny tilted yellow sticky note (`x: 296, y: 4`).
  - **Full Mechanical Office Keyboard (`x: 28..326, y: 38..138`):** 4 keycap rows with vermilion red `ESC` key, teal `Enter` key, sculpted spacebar, and realistic drop shadow (`rgba(0,0,0,0.34)`).
  - **Ergonomic Wireless Mouse (`x: 352..404, y: 48..130`):** Rounded profile, scroll wheel, click seam, and cast shadow right beside the keyboard.
  - **Braided USB Cable (`x: 230..248, y: 134..166`):** Plugs directly into the top of Button C's matte-graphite housing and routes neatly underneath the keyboard toward the monitor.
  - **Left of Button C (`x: 18..122, y: 174..386`):**
    - Steaming ceramic office coffee mug on a stitched cork coaster (`y: 174..264`, animated `.steam-1` & `.steam-2`).
    - Tilted yellow sticky note (`rotate(-6)`) with red underline + angled ballpoint pen (`y: 286..382`).
  - **Right of Button C (`x: 342..436, y: 168..388`):**
    - Spiral office notepad (`rotate(3)`) with wire rings, ruled lines, and a red crossed-out meeting agenda item (`y: 168..288`).
    - Overhead potted desk succulent rosette in terracotta pot (`y: 304..376`).
  - **Center Landing Zone (`x: 132..328, y: 164..358`):** Dedicated unobstructed space for Button C.

### 4.3 Button C Physical Desk Housing (No Outer Card)
- **Positioning:** `position: absolute; left: 50%; top: 39.2%; transform: translateX(-50%);` (inner `#hw-shake-box` wraps the housing so shake animations never overwrite `-translate-x-1/2`).
- **Outer Desk Housing (`.desk-button-housing`):** Compact rounded-square matte-graphite chassis (`p-3 sm:p-3.5`, `rounded-[26px]`), chamfered rim gradient, 6px solid physical base lip + deep ambient desk shadow (`0 18px 28px -4px rgba(0,0,0,0.65)`).
- **Circular Socket:** `156×156px` desktop / `124×124px` mobile (`--hw-socket`), deep inner recessed shadow.
- **Vermilion Abort Button (`.abort-button-c`):** `132×132px` desktop / `104×104px` mobile, radial gradient `#ff4526 → #c8230c`, 7px 3D skirt `#591106`, presses `translateY(5px) scale(0.985)` on `:active`.
- **Frosted Crystal Acrylic Safety Guard (`.acrylic-cover-c`):** Hinged at top via metallic hinge bar, `backdrop-filter: blur(2.5px)`, specular highlight gradient, `GUARD` + `▲ LIFT` pills. Opens with spring cubic-bezier `rotateX(112deg) translateY(-10px)`.
- **Armed Feedback:**
  - `.desk-armed-glow` radial vermilion spill (`circle at 50% 62%`) illuminates the desk mat, keyboard edge, coffee mug, and notepad.
  - Compact floating desk status pill anchored at `bottom: 20px` (right above the front desk bevel): status LED dot + `SAFE · LIFT GUARD` / `ARMED · READY TO EJECT` + session impact counter (`03×`) + `Re-latch` link.

### 4.4 Preserved Views 2 & 3
- **View 2 — Resignation Letter Drawer (`#full-drawer`):** Keeps the dark Hardware Minimal (`C`) console palette (`#111214` background, `#181a1d` panel, `#fafafa` crisp email preview sheet inside, 4-button color-coded Spice Dial, 3 inline fields, `COPY TEXT` / `OPEN EMAIL` / `4:5 CARD ↗` row, and full-width emerald `HOLD 1.5s · I ACTUALLY SENT IT` switch).
- **View 3 — 4:5 Share Card (`1080×1350px` Canvas):** Dark outer frame (`#111214`, `#2d3138` rounded border), vermilion dot + `EJECTION NOTICE` + color-coded Spice Pill header, crisp `#fafafa` inner email card with `To / From / Subject` header, wrapped body text, optional dark `TRIGGER:` stamp, and footer telemetry (`1 OF [N] WHO WANTED TO QUIT TODAY` + `SITE_URL`).

---

## 5. Motion & Accessibility Guardrails

- Respect `@media (prefers-reduced-motion: reduce)`: disable clock second-hand animation, coffee steam float, pulsing presence dot, housing shake, and desk jostle while keeping cover open/close and button press states crisp and clear.
- Full keyboard navigation: acrylic cover, quit button, re-latch toggle, culprit chips, spice buttons, and hold-to-send switch (`Space` / `Enter` hold support) must remain focusable and screen-reader labeled; decorative SVG desk art carries `aria-hidden="true"`.
