import type { DeskStatusKey } from '../i18n';

export const SHATTER_HITS = 10;
export const BUTTON_WEAR_START_HITS = SHATTER_HITS;
export const MAX_BUTTON_WEAR_HITS = 100;

export type DeskDamageStage =
  | 'intact'
  | 'rattled'
  | 'spilled'
  | 'cracked'
  | 'fracturing'
  | 'critical'
  | 'shattered';

export interface ItemTransform {
  x: number;
  y: number;
  rotate: number;
  scale?: number;
}

export interface PoppedKeycap {
  id: string;
  /** Original keycap position inside keyboard local coords (for showing empty dark socket) */
  socketX: number;
  socketY: number;
  socketW: number;
  socketH: number;
  /** World SVG position where the popped keycap landed */
  x: number;
  y: number;
  rotate: number;
  color: string;
  minHits: number;
}

export interface CoffeeDrop {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotate: number;
  minHits: number;
}

export interface SoilCrumb {
  cx: number;
  cy: number;
  r: number;
  minHits: number;
}

export interface LooseLeaf {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  minHits: number;
}

export interface ImpactParticle {
  id: string;
  kind: 'coffee' | 'splinter' | 'dust' | 'spark' | 'ceramic';
  /** Start coordinates in 460x420 SVG space */
  x: number;
  y: number;
  /** Delta travel in SVG units */
  dx: number;
  dy: number;
  rot: number;
  size: number;
  delayMs: number;
}

export interface SlabDefinition {
  id: string;
  clipPathD: string;
  /** Transform origin in 460x420 SVG coordinates */
  originX: number;
  originY: number;
  /** Resting displacement after shatter */
  shatterX: number;
  shatterY: number;
  shatterRotate: number;
  shatterScale: number;
  /** Slight pre-shatter split on hit 8-9 */
  preSplitX: number;
  preSplitY: number;
  preSplitRotate: number;
}

export interface CrackRay {
  id: string;
  points: [number, number][];
  /** Hit threshold when this ray starts appearing */
  startHit: number;
  /** Secondary splinter offshoots */
  branches: {
    d: string;
    minHits: number;
  }[];
}

export interface DeskVisualState {
  hits: number;
  stage: DeskDamageStage;
  isShattered: boolean;
  /** 0..1 damage progress up to shatter */
  progress: number;
  /** Shake amplitude (px) and rotation (deg) for this hit */
  shakeAmpPx: number;
  shakeRotDeg: number;
  shakeDurationMs: number;
  /** Coffee state */
  coffeeSpillLevel: number; // 0..1
  mugCracked: boolean;
  potCracked: boolean;
  /** Per-item cumulative resting transforms */
  items: {
    monitor: ItemTransform;
    monitorSticky: ItemTransform;
    keyboard: ItemTransform;
    mouse: ItemTransform;
    coaster: ItemTransform;
    mug: ItemTransform;
    stickyNote: ItemTransform;
    pen: ItemTransform;
    notepad: ItemTransform;
    loosePage: ItemTransform & { visible: boolean };
    succulent: ItemTransform;
    buttonHousing: ItemTransform;
  };
  /** Status pill telemetry text when cover is open */
  statusLabel: string | null;
  /** Semantic key for localized status pill rendering */
  statusKey: DeskStatusKey | null;
}

export interface ButtonScuff {
  id: string;
  minHits: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  kind: 'scratch' | 'smudge';
}

export interface ButtonCrack {
  id: string;
  minHits: number;
  d: string;
  width: number;
  /** True for deep central fissures that leak inner red-orange LED glow */
  glows: boolean;
}

export interface ButtonRimChip {
  id: string;
  minHits: number;
  points: string;
}

export interface ButtonLabelChip {
  id: string;
  minHits: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number;
}

export interface HousingScar {
  id: string;
  minHits: number;
  kind: 'ding' | 'crack' | 'coffee';
  d?: string;
  cx?: number;
  cy?: number;
  r?: number;
  width?: number;
}

export interface ButtonWearState {
  hits: number;
  /** Smooth 0..1 front-loaded wear progression across hits 0..100 */
  wearLevel: number;
  /** Linear 0..1 ratio across hits 0..100 */
  linearWear: number;
  /** Permanent spring sag in px (0 -> 5.2) */
  depressPx: number;
  /** Height shaved off the 3D red skirt shadow in px (0 -> 4.6) */
  lipLossPx: number;
  /** Subtle permanent tilt of the cap face in deg */
  capTiltDeg: number;
  /** CSS filter factors for dulling/scuffing the factory red gloss */
  capBrightness: number;
  capSaturate: number;
  /** Specular glossy highlight opacity (1 -> 0.14) */
  glossOpacity: number;
  /** Matte worn-center smudge/scorch opacity (0 -> 0.56) */
  scorchOpacity: number;
  /** Warm inner LED glow leaking through cracks (0 -> 0.92) */
  crackGlowOpacity: number;
  /** Distressed silkscreen lettering transforms */
  labelOpacity: number;
  labelShiftX: number;
  labelShiftY: number;
  labelTiltDeg: number;
  /** Outer graphite housing scuff/grime halo opacity */
  housingDirtOpacity: number;
  /** Whether the internal backlight LED starts flickering from trauma */
  ledFlickering: boolean;
  /** Current impact strike coordinates inside 120x120 button SVG space */
  strikeX: number;
  strikeY: number;
}

/** Button impact epicenter in 460x420 viewBox */
export const IMPACT_CENTER: [number, number] = [230, 255];

/**
 * 8 coherent jagged fault rays radiating from IMPACT_CENTER (230, 255) to the desk perimeter.
 * Shared vertices guarantee seamless tiling for the 8 shatter slabs and exact alignment with cracks.
 */
export const FAULT_RAYS: CrackRay[] = [
  {
    id: 'ray-0',
    startHit: 4,
    points: [
      [230, 255],
      [206, 212],
      [188, 174],
      [166, 134],
      [152, 86],
      [132, 44],
      [118, 0],
    ],
    branches: [
      { d: 'M188 174 L160 164 L142 146', minHits: 6 },
      { d: 'M152 86 L124 94 L106 82', minHits: 8 },
    ],
  },
  {
    id: 'ray-1',
    startHit: 4,
    points: [
      [230, 255],
      [248, 208],
      [266, 168],
      [282, 122],
      [292, 76],
      [306, 36],
      [312, 0],
    ],
    branches: [
      { d: 'M266 168 L294 156 L316 144', minHits: 6 },
      { d: 'M282 122 L262 104 L250 86', minHits: 8 },
    ],
  },
  {
    id: 'ray-2',
    startHit: 5,
    points: [
      [230, 255],
      [278, 232],
      [326, 210],
      [368, 186],
      [416, 168],
      [460, 148],
    ],
    branches: [
      { d: 'M326 210 L344 234 L366 244', minHits: 7 },
      { d: 'M368 186 L378 158 L396 142', minHits: 8 },
    ],
  },
  {
    id: 'ray-3',
    startHit: 5,
    points: [
      [230, 255],
      [282, 266],
      [330, 278],
      [378, 294],
      [420, 304],
      [460, 316],
    ],
    branches: [
      { d: 'M330 278 L348 308 L368 326', minHits: 7 },
      { d: 'M378 294 L402 278 L424 272', minHits: 9 },
    ],
  },
  {
    id: 'ray-4',
    startHit: 4,
    points: [
      [230, 255],
      [258, 298],
      [284, 336],
      [308, 372],
      [332, 402],
      [346, 420],
    ],
    branches: [
      { d: 'M284 336 L314 342 L338 356', minHits: 6 },
      { d: 'M308 372 L288 394 L274 412', minHits: 8 },
    ],
  },
  {
    id: 'ray-5',
    startHit: 5,
    points: [
      [230, 255],
      [204, 302],
      [184, 342],
      [162, 378],
      [146, 404],
      [134, 420],
    ],
    branches: [
      { d: 'M184 342 L152 338 L128 352', minHits: 7 },
      { d: 'M162 378 L184 396 L196 414', minHits: 9 },
    ],
  },
  {
    id: 'ray-6',
    startHit: 6,
    points: [
      [230, 255],
      [182, 268],
      [136, 276],
      [92, 286],
      [44, 294],
      [0, 302],
    ],
    branches: [
      { d: 'M136 276 L118 304 L98 322', minHits: 7 },
      { d: 'M92 286 L74 264 L54 252', minHits: 9 },
    ],
  },
  {
    id: 'ray-7',
    startHit: 4,
    points: [
      [230, 255],
      [184, 234],
      [142, 214],
      [96, 194],
      [52, 174],
      [0, 152],
    ],
    branches: [
      { d: 'M142 214 L126 184 L108 164', minHits: 6 },
      { d: 'M96 194 L78 220 L58 234', minHits: 8 },
    ],
  },
];

function ptsToPath(pts: [number, number][], close = false): string {
  const head = pts[0];
  const rest = pts.slice(1).map(([x, y]) => `L${x} ${y}`).join(' ');
  return `M${head[0]} ${head[1]} ${rest}${close ? ' Z' : ''}`;
}

function buildSlabPolygon(
  rayA: [number, number][],
  corners: [number, number][],
  rayB: [number, number][],
): string {
  const reversedB = [...rayB].reverse().slice(0, -1); // exclude duplicate epicenter at end
  return ptsToPath([...rayA, ...corners, ...reversedB], true);
}

/** 8 interlocking tabletop slabs covering 100% of 0..460 x 0..420 */
export const DESK_SLABS: SlabDefinition[] = [
  {
    id: 'slab-0',
    clipPathD: buildSlabPolygon(FAULT_RAYS[0].points, [], FAULT_RAYS[1].points),
    originX: 222,
    originY: 96,
    shatterX: -4,
    shatterY: -18,
    shatterRotate: -4.5,
    shatterScale: 0.94,
    preSplitX: -1,
    preSplitY: -2.2,
    preSplitRotate: -0.5,
  },
  {
    id: 'slab-1',
    clipPathD: buildSlabPolygon(FAULT_RAYS[1].points, [[460, 0]], FAULT_RAYS[2].points),
    originX: 370,
    originY: 92,
    shatterX: 18,
    shatterY: -14,
    shatterRotate: 7.5,
    shatterScale: 0.93,
    preSplitX: 2.2,
    preSplitY: -1.8,
    preSplitRotate: 0.7,
  },
  {
    id: 'slab-2',
    clipPathD: buildSlabPolygon(FAULT_RAYS[2].points, [], FAULT_RAYS[3].points),
    originX: 382,
    originY: 236,
    shatterX: 22,
    shatterY: 4,
    shatterRotate: 5.5,
    shatterScale: 0.93,
    preSplitX: 2.6,
    preSplitY: 0.5,
    preSplitRotate: 0.6,
  },
  {
    id: 'slab-3',
    clipPathD: buildSlabPolygon(FAULT_RAYS[3].points, [[460, 420]], FAULT_RAYS[4].points),
    originX: 384,
    originY: 356,
    shatterX: 17,
    shatterY: 19,
    shatterRotate: -8,
    shatterScale: 0.92,
    preSplitX: 2.1,
    preSplitY: 2.4,
    preSplitRotate: -0.8,
  },
  {
    id: 'slab-4',
    clipPathD: buildSlabPolygon(FAULT_RAYS[4].points, [], FAULT_RAYS[5].points),
    originX: 236,
    originY: 360,
    shatterX: 3,
    shatterY: 24,
    shatterRotate: 4,
    shatterScale: 0.9,
    preSplitX: 0.4,
    preSplitY: 3.1,
    preSplitRotate: 0.5,
  },
  {
    id: 'slab-5',
    clipPathD: buildSlabPolygon(FAULT_RAYS[5].points, [[0, 420]], FAULT_RAYS[6].points),
    originX: 92,
    originY: 352,
    shatterX: -18,
    shatterY: 17,
    shatterRotate: 7,
    shatterScale: 0.92,
    preSplitX: -2.2,
    preSplitY: 2.2,
    preSplitRotate: 0.7,
  },
  {
    id: 'slab-6',
    clipPathD: buildSlabPolygon(FAULT_RAYS[6].points, [], FAULT_RAYS[7].points),
    originX: 90,
    originY: 228,
    shatterX: -22,
    shatterY: 3,
    shatterRotate: -6.5,
    shatterScale: 0.93,
    preSplitX: -2.5,
    preSplitY: 0.4,
    preSplitRotate: -0.6,
  },
  {
    id: 'slab-7',
    clipPathD: buildSlabPolygon(FAULT_RAYS[7].points, [[0, 0]], FAULT_RAYS[0].points),
    originX: 98,
    originY: 96,
    shatterX: -16,
    shatterY: -15,
    shatterRotate: -7.2,
    shatterScale: 0.93,
    preSplitX: -2.0,
    preSplitY: -1.9,
    preSplitRotate: -0.7,
  },
];

/** Compute partial SVG polyline path along a fault ray based on hit count */
export function getCrackRayPath(ray: CrackRay, hits: number): string | null {
  if (hits < ray.startHit) return null;
  const maxIdx = ray.points.length - 1;
  // Grow from 2 segments at startHit up to full edge reach by hit 8
  const span = Math.max(1, SHATTER_HITS - 2 - ray.startHit);
  const ratio = Math.min(1, 0.34 + ((hits - ray.startHit) / span) * 0.66);
  const exactSegments = ratio * maxIdx;
  const fullSegments = Math.floor(exactSegments);
  const frac = exactSegments - fullSegments;

  const pts: [number, number][] = ray.points.slice(0, fullSegments + 1);
  if (fullSegments < maxIdx && frac > 0.02) {
    const [x1, y1] = ray.points[fullSegments];
    const [x2, y2] = ray.points[fullSegments + 1];
    pts.push([+(x1 + (x2 - x1) * frac).toFixed(1), +(y1 + (y2 - y1) * frac).toFixed(1)]);
  }
  return ptsToPath(pts, false);
}

/** Popped mechanical keycaps that eject from the keyboard on escalating hits */
export const POPPED_KEYCAPS: PoppedKeycap[] = [
  {
    id: 'key-esc',
    socketX: 10,
    socketY: 10,
    socketW: 17,
    socketH: 15,
    x: 16,
    y: 146,
    rotate: -38,
    color: 'var(--accent)',
    minHits: 4,
  },
  {
    id: 'key-r2-6',
    socketX: 132,
    socketY: 29,
    socketW: 16,
    socketH: 15,
    x: 148,
    y: 150,
    rotate: 27,
    color: 'var(--keycap)',
    minHits: 5,
  },
  {
    id: 'key-enter',
    socketX: 251,
    socketY: 48,
    socketW: 37,
    socketH: 15,
    x: 296,
    y: 148,
    rotate: 19,
    color: 'var(--stamp)',
    minHits: 6,
  },
  {
    id: 'key-r1-9',
    socketX: 183,
    socketY: 10,
    socketW: 16,
    socketH: 15,
    x: 212,
    y: 146,
    rotate: -52,
    color: 'var(--keycap)',
    minHits: 7,
  },
  {
    id: 'key-r3-3',
    socketX: 80,
    socketY: 48,
    socketW: 16,
    socketH: 15,
    x: 112,
    y: 162,
    rotate: 64,
    color: 'var(--keycap)',
    minHits: 8,
  },
  {
    id: 'key-r1-4',
    socketX: 88,
    socketY: 10,
    socketW: 16,
    socketH: 15,
    x: 276,
    y: 18,
    rotate: -24,
    color: 'var(--keycap)',
    minHits: 10,
  },
];

/** Persistent coffee spatter drops accumulating around the mug */
export const COFFEE_DROPS: CoffeeDrop[] = [
  { cx: 106, cy: 204, rx: 3.5, ry: 2.6, rotate: 20, minHits: 1 },
  { cx: 99, cy: 248, rx: 4.2, ry: 3, rotate: -15, minHits: 1 },
  { cx: 42, cy: 263, rx: 3, ry: 2.3, rotate: 10, minHits: 1 },
  { cx: 120, cy: 232, rx: 5.5, ry: 3.6, rotate: 34, minHits: 2 },
  { cx: 112, cy: 264, rx: 4.5, ry: 3.1, rotate: -22, minHits: 2 },
  { cx: 28, cy: 256, rx: 4, ry: 2.8, rotate: 12, minHits: 3 },
  { cx: 132, cy: 250, rx: 6, ry: 4.2, rotate: -8, minHits: 3 },
  { cx: 126, cy: 278, rx: 5.2, ry: 3.6, rotate: 18, minHits: 4 },
  { cx: 88, cy: 294, rx: 6.5, ry: 4.4, rotate: -26, minHits: 4 },
  { cx: 142, cy: 222, rx: 4.5, ry: 3.2, rotate: 41, minHits: 5 },
  { cx: 146, cy: 284, rx: 5, ry: 3.5, rotate: -14, minHits: 6 },
  { cx: 114, cy: 312, rx: 5.5, ry: 3.4, rotate: 25, minHits: 7 },
];

/** Spilled potting soil crumbs near the succulent */
export const SOIL_CRUMBS: SoilCrumb[] = [
  { cx: 368, cy: 334, r: 2.4, minHits: 3 },
  { cx: 356, cy: 348, r: 3.1, minHits: 3 },
  { cx: 374, cy: 366, r: 2.2, minHits: 4 },
  { cx: 348, cy: 362, r: 2.8, minHits: 5 },
  { cx: 360, cy: 374, r: 3.6, minHits: 5 },
  { cx: 342, cy: 342, r: 2.6, minHits: 6 },
  { cx: 382, cy: 382, r: 3.2, minHits: 7 },
  { cx: 334, cy: 372, r: 2.9, minHits: 8 },
  { cx: 364, cy: 388, r: 3.8, minHits: 9 },
  { cx: 348, cy: 392, r: 3.0, minHits: 10 },
];

/** Loose succulent leaves shaken free */
export const LOOSE_LEAVES: LooseLeaf[] = [
  { x: 346, y: 354, rotate: -34, scale: 0.85, minHits: 5 },
  { x: 374, y: 384, rotate: 48, scale: 0.9, minHits: 7 },
  { x: 332, y: 376, rotate: -72, scale: 0.8, minHits: 10 },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Small deterministic wiggle so every single click visibly shifts items even between major thresholds */
function hitJitter(hits: number, seed: number): number {
  if (hits <= 0) return 0;
  return Math.sin(hits * 2.37 + seed * 1.91) * 1.4;
}

/**
 * Bounded deterministic multi-harmonic wave in [-1, 1] for post-shatter rubble motion.
 * Uses two incommensurate frequencies so consecutive slams visibly shift items without
 * drifting off-stage or locking into a short loop, even past 60+ hits.
 */
function rubbleWave(postHits: number, seed: number): number {
  if (postHits <= 0) return 0;
  return (
    Math.sin(postHits * 2.13 + seed * 1.73) * 0.65 +
    Math.cos(postHits * 3.47 + seed * 2.91) * 0.35
  );
}

function rubbleShift(
  postHits: number,
  seed: number,
  ampX: number,
  ampY: number,
  ampRot: number,
  biasX = 0,
  biasY = 0,
): { x: number; y: number; rotate: number } {
  if (postHits <= 0) {
    return { x: 0, y: 0, rotate: 0 };
  }
  return {
    x: biasX + rubbleWave(postHits, seed) * ampX,
    y: biasY + rubbleWave(postHits, seed + 37.3) * ampY,
    rotate: rubbleWave(postHits, seed + 73.7) * ampRot,
  };
}

export function getDamageStage(hits: number): DeskDamageStage {
  if (hits <= 0) return 'intact';
  if (hits <= 1) return 'rattled';
  if (hits <= 3) return 'spilled';
  if (hits <= 5) return 'cracked';
  if (hits <= 7) return 'fracturing';
  if (hits < SHATTER_HITS) return 'critical';
  return 'shattered';
}

function z(n: number): number {
  return n === 0 ? 0 : n;
}

function makeTransform(x: number, y: number, rotate: number, scale?: number): ItemTransform {
  return scale !== undefined
    ? { x: z(x), y: z(y), rotate: z(rotate), scale }
    : { x: z(x), y: z(y), rotate: z(rotate) };
}

/** Compute transform for a fractured desk slab (pre-split on hits 8-9, shattered + rubble jostle on 10+) */
export function getSlabTransform(
  slab: SlabDefinition,
  index: number,
  rawHits: number,
): { x: number; y: number; rotate: number; scale: number } {
  const hits = Math.max(0, Math.floor(rawHits));
  if (hits < SHATTER_HITS) {
    return {
      x: z(slab.preSplitX),
      y: z(slab.preSplitY),
      rotate: z(slab.preSplitRotate),
      scale: 0.996,
    };
  }
  const postHits = hits - SHATTER_HITS;
  const shift = rubbleShift(postHits, 101 + index * 11, 3, 3, 1.6);
  return {
    x: z(slab.shatterX + shift.x),
    y: z(slab.shatterY + shift.y),
    rotate: z(slab.shatterRotate + shift.rotate),
    scale: slab.shatterScale,
  };
}

/** Compute world transform for a popped mechanical keycap, including post-shatter skittering */
export function getPoppedKeycapTransform(
  keycap: PoppedKeycap,
  index: number,
  rawHits: number,
): ItemTransform {
  const hits = Math.max(0, Math.floor(rawHits));
  const isShattered = hits >= SHATTER_HITS;
  const postHits = isShattered ? hits - SHATTER_HITS : 0;
  const shift = rubbleShift(postHits, 201 + index * 13, 9, 8, 32);
  return makeTransform(
    keycap.x + (isShattered ? 6 : 0) + shift.x,
    keycap.y + (isShattered ? 7 : 0) + shift.y,
    keycap.rotate + (isShattered ? 22 : 0) + shift.rotate,
  );
}

/** Compute CSS translation offset for a spilled soil crumb, including post-shatter scatter */
export function getSoilCrumbOffset(index: number, rawHits: number): { x: number; y: number } {
  const hits = Math.max(0, Math.floor(rawHits));
  const isShattered = hits >= SHATTER_HITS;
  const postHits = isShattered ? hits - SHATTER_HITS : 0;
  const shift = rubbleShift(postHits, 301 + index * 7, 4, 4, 0);
  return {
    x: z((isShattered ? 12 : 0) + shift.x),
    y: z((isShattered ? 10 : 0) + shift.y),
  };
}

/** Progressive fine surface scratches & subtle matte scuff rings in 120x120 dome space (starts > 10x) */
export const BUTTON_SCUFFS: readonly ButtonScuff[] = [
  { id: 'bs-1', minHits: 11, x1: 42, y1: 40, x2: 56, y2: 47, width: 0.9, kind: 'scratch' },
  { id: 'bs-2', minHits: 13, x1: 74, y1: 37, x2: 61, y2: 48, width: 0.85, kind: 'scratch' },
  { id: 'bs-3', minHits: 16, x1: 34, y1: 68, x2: 50, y2: 61, width: 0.9, kind: 'scratch' },
  { id: 'bs-4', minHits: 19, x1: 64, y1: 75, x2: 81, y2: 66, width: 0.95, kind: 'scratch' },
  { id: 'bs-5', minHits: 22, x1: 46, y1: 27, x2: 65, y2: 31, width: 0.8, kind: 'scratch' },
  { id: 'bs-6', minHits: 26, x1: 60, y1: 60, x2: 60, y2: 60, width: 20, kind: 'smudge' },
  { id: 'bs-7', minHits: 30, x1: 42, y1: 78, x2: 54, y2: 88, width: 0.95, kind: 'scratch' },
  { id: 'bs-8', minHits: 35, x1: 26, y1: 49, x2: 40, y2: 56, width: 0.9, kind: 'scratch' },
  { id: 'bs-9', minHits: 40, x1: 80, y1: 45, x2: 93, y2: 53, width: 0.9, kind: 'scratch' },
  { id: 'bs-10', minHits: 46, x1: 29, y1: 79, x2: 45, y2: 73, width: 1.0, kind: 'scratch' },
  { id: 'bs-11', minHits: 52, x1: 71, y1: 24, x2: 82, y2: 36, width: 0.85, kind: 'scratch' },
  { id: 'bs-12', minHits: 58, x1: 35, y1: 30, x2: 43, y2: 42, width: 0.95, kind: 'scratch' },
  { id: 'bs-13', minHits: 64, x1: 69, y1: 82, x2: 83, y2: 75, width: 1.0, kind: 'scratch' },
  { id: 'bs-14', minHits: 71, x1: 22, y1: 58, x2: 36, y2: 62, width: 0.9, kind: 'scratch' },
  { id: 'bs-15', minHits: 78, x1: 74, y1: 57, x2: 94, y2: 46, width: 0.95, kind: 'scratch' },
  { id: 'bs-16', minHits: 84, x1: 42, y1: 92, x2: 60, y2: 95, width: 1.0, kind: 'scratch' },
  { id: 'bs-17', minHits: 90, x1: 56, y1: 19, x2: 72, y2: 26, width: 0.9, kind: 'scratch' },
  { id: 'bs-18', minHits: 96, x1: 84, y1: 68, x2: 72, y2: 84, width: 1.05, kind: 'scratch' },
] as const;

/** Progressive razor-thin hairline crazing & fractures in 120x120 dome space (starts > 10x) */
export const BUTTON_CRACKS: readonly ButtonCrack[] = [
  { id: 'bc-1', minHits: 12, d: 'M58 44 L53 35 L56 26', width: 0.7, glows: false },
  { id: 'bc-2', minHits: 15, d: 'M65 73 L72 82 L70 93', width: 0.75, glows: false },
  { id: 'bc-3', minHits: 19, d: 'M39 55 L26 49 L14 54', width: 0.8, glows: true },
  { id: 'bc-4', minHits: 24, d: 'M81 51 L94 45 L108 50', width: 0.85, glows: true },
  { id: 'bc-5', minHits: 29, d: 'M56 26 L46 15 L47 4', width: 0.85, glows: false },
  { id: 'bc-6', minHits: 35, d: 'M46 74 L35 86 L24 94', width: 0.9, glows: true },
  { id: 'bc-7', minHits: 42, d: 'M74 37 L88 26 L99 20', width: 0.95, glows: true },
  { id: 'bc-8', minHits: 50, d: 'M53 35 L39 29 L27 18', width: 1.0, glows: true },
  { id: 'bc-9', minHits: 58, d: 'M70 93 L77 105 L75 117', width: 1.05, glows: true },
  { id: 'bc-10', minHits: 66, d: 'M26 49 L19 36 L8 31', width: 1.05, glows: true },
  { id: 'bc-11', minHits: 74, d: 'M94 45 L103 61 L115 68', width: 1.1, glows: true },
  { id: 'bc-12', minHits: 84, d: 'M35 86 L46 99 L44 114', width: 1.15, glows: true },
  { id: 'bc-13', minHits: 94, d: 'M72 82 L88 86 L104 82', width: 1.2, glows: true },
] as const;

/** Slim chipped bites flush against the outer r=60 circular rim (starts > 10x) */
export const BUTTON_RIM_CHIPS: readonly ButtonRimChip[] = [
  { id: 'rc-1', minHits: 16, points: '86,2 98,10 92,15 84,8' },
  { id: 'rc-2', minHits: 27, points: '0,54 0,66 5,62 5,58' },
  { id: 'rc-3', minHits: 38, points: '120,54 120,66 115,62 115,58' },
  { id: 'rc-4', minHits: 50, points: '13,98 22,107 24,101 18,95' },
  { id: 'rc-5', minHits: 62, points: '98,106 107,97 101,95 95,101' },
  { id: 'rc-6', minHits: 74, points: '54,0 66,0 62,5 58,5' },
  { id: 'rc-7', minHits: 85, points: '55,120 67,120 64,115 58,115' },
  { id: 'rc-8', minHits: 95, points: '14,22 22,13 24,19 18,24' },
] as const;

/** Tiny bright-red flecks that chip away at the white QUIT / EJECT silkscreen (starts > 10x) */
export const BUTTON_LABEL_CHIPS: readonly ButtonLabelChip[] = [
  { id: 'lc-1', minHits: 15, x: 47, y: 69, w: 3.0, h: 1.8, rotate: -18 },
  { id: 'lc-2', minHits: 21, x: 64, y: 47, w: 2.6, h: 3.4, rotate: 24 },
  { id: 'lc-3', minHits: 31, x: 36, y: 50, w: 3.0, h: 2.2, rotate: -12 },
  { id: 'lc-4', minHits: 41, x: 75, y: 53, w: 3.2, h: 2.0, rotate: 32 },
  { id: 'lc-5', minHits: 53, x: 56, y: 71, w: 3.2, h: 1.8, rotate: 14 },
  { id: 'lc-6', minHits: 65, x: 49, y: 46, w: 3.4, h: 2.2, rotate: -26 },
  { id: 'lc-7', minHits: 79, x: 68, y: 56, w: 3.6, h: 2.4, rotate: 16 },
  { id: 'lc-8', minHits: 92, x: 39, y: 56, w: 3.2, h: 2.0, rotate: 28 },
] as const;

/** Subtle outer graphite button housing scrapes, coffee flecks & hairline cracks (starts > 10x) */
export const HOUSING_SCARS: readonly HousingScar[] = [
  { id: 'hs-1', minHits: 13, kind: 'coffee', cx: 18, cy: 112, r: 2.8 },
  { id: 'hs-2', minHits: 18, kind: 'ding', d: 'M12 19 L25 11', width: 1.0 },
  { id: 'hs-3', minHits: 26, kind: 'coffee', cx: 26, cy: 132, r: 3.4 },
  { id: 'hs-4', minHits: 34, kind: 'ding', d: 'M134 12 L147 22', width: 1.1 },
  { id: 'hs-5', minHits: 44, kind: 'crack', d: 'M128 148 L120 134 L123 124', width: 1.25 },
  { id: 'hs-6', minHits: 56, kind: 'crack', d: 'M8 62 L21 67 L18 76', width: 1.2 },
  { id: 'hs-7', minHits: 68, kind: 'ding', d: 'M146 118 L138 134', width: 1.15 },
  { id: 'hs-8', minHits: 80, kind: 'crack', d: 'M86 4 L80 14 L84 22', width: 1.3 },
  { id: 'hs-9', minHits: 94, kind: 'crack', d: 'M32 156 L40 142 L35 132', width: 1.35 },
] as const;

/**
 * Deterministic wear & tear physics for the QUIT button cap, silkscreen label,
 * return spring, and outer housing. Button stays pristine and vibrant red
 * through hit 10x, then wears progressively across hits 11..100+ while keeping
 * its signature bright vermilion punch.
 */
export function computeButtonWearState(rawHits: number, impactSeq = 0): ButtonWearState {
  const hits = Math.max(0, Math.floor(rawHits));
  const wearHits = Math.max(0, hits - BUTTON_WEAR_START_HITS);
  const maxSpan = Math.max(1, MAX_BUTTON_WEAR_HITS - BUTTON_WEAR_START_HITS);
  const linearWear = clamp(wearHits / maxSpan, 0, 1);
  const wearLevel =
    wearHits === 0 ? 0 : clamp(Math.log1p(wearHits) / Math.log1p(maxSpan), 0, 1);

  const depressPx = wearHits === 0 ? 0 : +(wearLevel * 4.4).toFixed(2);
  const lipLossPx = wearHits === 0 ? 0 : +(wearLevel * 3.8).toFixed(2);

  // Subtle bounded tilt only after wear begins (> 10x)
  const capTiltDeg =
    wearHits === 0 ? 0 : +(rubbleWave(wearHits, 55) * (0.35 + wearLevel * 1.65)).toFixed(2);
  const labelShiftX =
    wearHits === 0 ? 0 : +(rubbleWave(wearHits, 61) * (0.4 + wearLevel * 1.8)).toFixed(2);
  const labelShiftY =
    wearHits === 0 ? 0 : +(rubbleWave(wearHits, 67) * (0.35 + wearLevel * 1.4)).toFixed(2);
  const labelTiltDeg =
    wearHits === 0 ? 0 : +(rubbleWave(wearHits, 71) * (0.6 + wearLevel * 3.4)).toFixed(2);

  // Keep the red vivid and punchy even at 100x (minimal dimming, retained gloss)
  const capBrightness = +(1 - wearLevel * 0.06).toFixed(3);
  const capSaturate = +(1 - wearLevel * 0.04).toFixed(3);
  const glossOpacity = +(1 - wearLevel * 0.44).toFixed(3);
  const scorchOpacity = wearHits === 0 ? 0 : +(0.03 + wearLevel * 0.15).toFixed(3);
  const crackGlowOpacity =
    hits < 19 ? 0 : +(clamp((hits - 18) / 72, 0, 1) * 0.48).toFixed(3);
  const labelOpacity = +(1 - wearLevel * 0.2).toFixed(3);
  const housingDirtOpacity = wearHits === 0 ? 0 : +(0.04 + wearLevel * 0.22).toFixed(3);

  // Per-click strike point inside 120x120 button SVG space for fresh slap imprint ring
  const strikeAngle = (impactSeq * 2.39996 + hits * 0.61) % (Math.PI * 2);
  const strikeDist = impactSeq === 0 ? 0 : 8 + ((impactSeq * 13) % 24);
  const strikeX = +(60 + Math.cos(strikeAngle) * strikeDist).toFixed(1);
  const strikeY = +(60 + Math.sin(strikeAngle) * strikeDist).toFixed(1);

  return {
    hits,
    wearLevel: +wearLevel.toFixed(4),
    linearWear: +linearWear.toFixed(4),
    depressPx,
    lipLossPx,
    capTiltDeg,
    capBrightness,
    capSaturate,
    glossOpacity,
    scorchOpacity,
    crackGlowOpacity,
    labelOpacity,
    labelShiftX,
    labelShiftY,
    labelTiltDeg,
    housingDirtOpacity,
    ledFlickering: hits >= 60,
    strikeX,
    strikeY,
  };
}

/** Compute world transform for a loose succulent leaf, including post-shatter scatter */
export function getLooseLeafTransform(
  leaf: LooseLeaf,
  index: number,
  rawHits: number,
): ItemTransform {
  const hits = Math.max(0, Math.floor(rawHits));
  const isShattered = hits >= SHATTER_HITS;
  const postHits = isShattered ? hits - SHATTER_HITS : 0;
  const shift = rubbleShift(postHits, 401 + index * 17, 7, 7, 22);
  return makeTransform(
    leaf.x + (isShattered ? 10 : 0) + shift.x,
    leaf.y + (isShattered ? 12 : 0) + shift.y,
    leaf.rotate + shift.rotate,
    leaf.scale,
  );
}

export function computeDeskVisualState(rawHits: number): DeskVisualState {
  const hits = Math.max(0, Math.floor(rawHits));
  const clamped = Math.min(hits, SHATTER_HITS);
  const progress = clamped / SHATTER_HITS;
  const stage = getDamageStage(hits);
  const isShattered = hits >= SHATTER_HITS;
  // Unbounded post-shatter hit counter drives bounded rubble jostling on every click past shatter
  const postHits = isShattered ? hits - SHATTER_HITS : 0;

  // Escalating shake intensity on each click
  const shakeAmpPx = isShattered
    ? hits === SHATTER_HITS
      ? 14
      : 6.5
    : 2.5 + clamped * 0.95;
  const shakeRotDeg = isShattered
    ? hits === SHATTER_HITS
      ? 2.6
      : 1.1
    : 0.35 + clamped * 0.17;
  const shakeDurationMs = hits === SHATTER_HITS ? 460 : Math.round(190 + clamped * 18);

  // Smoothly escalating coffee spill level (0 at 0 hits -> 1.0 by hit 7+)
  const coffeeSpillLevel = hits === 0 ? 0 : clamp((hits / 7) ** 0.88, 0.12, 1);

  // Per-item cumulative drift (every hit moves them visibly outward & crooked)
  const pre = Math.min(hits, SHATTER_HITS - 1);
  const shatterBoost = isShattered ? 1 : 0;

  const monitorRubble = rubbleShift(postHits, 11, 5, 3, 3.5, 0, 1.5);
  const monitor = makeTransform(
    -(pre * 0.7) + hitJitter(clamped, 1) * 0.5 - shatterBoost * 6 + monitorRubble.x,
    -(pre * 0.45) - shatterBoost * 5 + monitorRubble.y,
    -(pre * 0.35) - shatterBoost * 3.8 + monitorRubble.rotate,
  );

  // Monitor sticky note tilts on hits 1-2, then detaches & flutters onto the desk at hit 3+
  const monitorStickyRubble = rubbleShift(postHits, 12, 12, 9, 18);
  const monitorSticky: ItemTransform =
    hits === 0
      ? { x: 0, y: 0, rotate: 0 }
      : hits === 1
        ? { x: 2, y: 3, rotate: 9 }
        : hits === 2
          ? { x: 5, y: 8, rotate: 19 }
          : makeTransform(
              -18 - pre * 1.4 - shatterBoost * 14 + hitJitter(clamped, 2) + monitorStickyRubble.x,
              26 + pre * 2.1 + shatterBoost * 16 + monitorStickyRubble.y,
              28 + pre * 4.2 + shatterBoost * 24 + monitorStickyRubble.rotate,
            );

  const keyboardRubble = rubbleShift(postHits, 13, 7, 5, 5);
  const keyboard = makeTransform(
    -(pre * 1.45) + hitJitter(clamped, 3) - shatterBoost * 12 + keyboardRubble.x,
    -(pre * 1.1) - shatterBoost * 9 + keyboardRubble.y,
    -(pre * 1.15) - shatterBoost * 7.5 + keyboardRubble.rotate,
  );

  const mouseRubble = rubbleShift(postHits, 14, 9, 9, 18, -3, 0);
  const mouse = makeTransform(
    pre * 2.1 + hitJitter(clamped, 4) + shatterBoost * 14 + mouseRubble.x,
    -(pre * 0.9) - shatterBoost * 11 + mouseRubble.y,
    pre * 3.8 + shatterBoost * 26 + mouseRubble.rotate,
  );

  const coasterRubble = rubbleShift(postHits, 15, 7, 7, 14, 3, 0);
  const coaster = makeTransform(
    -(pre * 0.85) + hitJitter(clamped, 5) * 0.5 - shatterBoost * 14 + coasterRubble.x,
    pre * 0.45 + shatterBoost * 5 + coasterRubble.y,
    -(pre * 1.1) - shatterBoost * 6 + coasterRubble.rotate,
  );

  // Mug slides off coaster starting hit 2, tips hard on hit 4+, tumbles on shatter
  const mugRubble = rubbleShift(postHits, 16, 9, 8, 22);
  const mug =
    hits === 0
      ? { x: 0, y: 0, rotate: 0 }
      : makeTransform(
          pre * 1.7 + (hits >= 4 ? 7 : 0) + hitJitter(clamped, 6) - shatterBoost * 18 + mugRubble.x,
          pre * 2.2 + (hits >= 4 ? 5 : 0) + shatterBoost * 14 + mugRubble.y,
          pre * 4.5 + (hits >= 4 ? 14 : 0) + shatterBoost * 34 + mugRubble.rotate,
        );

  const stickyNoteRubble = rubbleShift(postHits, 17, 8, 7, 16, 4, 0);
  const stickyNote = makeTransform(
    -(pre * 1.1) + hitJitter(clamped, 7) - shatterBoost * 15 + stickyNoteRubble.x,
    pre * 1.35 + shatterBoost * 14 + stickyNoteRubble.y,
    -(pre * 2.1) - shatterBoost * 16 + stickyNoteRubble.rotate,
  );

  // Ballpoint pen rolls noticeably on every single click toward the front edge
  const penRubble = rubbleShift(postHits, 18, 12, 7, 28, 0, -3);
  const pen = makeTransform(
    -(pre * 2.4) + hitJitter(clamped, 8) - shatterBoost * 12 + penRubble.x,
    pre * 3.4 + shatterBoost * 19 + penRubble.y,
    pre * 7.2 + shatterBoost * 38 + penRubble.rotate,
  );

  const notepadRubble = rubbleShift(postHits, 19, 7, 8, 11, -4, 0);
  const notepad = makeTransform(
    pre * 1.85 + hitJitter(clamped, 9) + shatterBoost * 17 + notepadRubble.x,
    pre * 1.1 + shatterBoost * 10 + notepadRubble.y,
    pre * 2.2 + shatterBoost * 12 + notepadRubble.rotate,
  );

  const loosePageRubble = rubbleShift(postHits, 20, 10, 9, 18, 3, 0);
  const loosePage: ItemTransform & { visible: boolean } = {
    visible: hits >= 6,
    x: hits >= 6 ? z(-24 - (pre - 6) * 5 - shatterBoost * 14 + loosePageRubble.x) : 0,
    y: hits >= 6 ? z(18 + (pre - 6) * 4 + shatterBoost * 12 + loosePageRubble.y) : 0,
    rotate: hits >= 6 ? z(-18 - (pre - 6) * 6 - shatterBoost * 19 + loosePageRubble.rotate) : 0,
  };

  const succulentRubble = rubbleShift(postHits, 21, 6, 6, 16, -4, -3);
  const succulent = makeTransform(
    pre * 1.55 + hitJitter(clamped, 10) + shatterBoost * 15 + succulentRubble.x,
    pre * 1.65 + shatterBoost * 15 + succulentRubble.y,
    -(pre * 3.2) - shatterBoost * 24 + succulentRubble.rotate,
  );

  const buttonRubble = rubbleShift(postHits, 22, 2.5, 2, 2.2);
  const buttonHousing = makeTransform(
    isShattered ? -3 + buttonRubble.x : hitJitter(clamped, 20) * 0.4,
    isShattered ? 6 + buttonRubble.y : 0,
    isShattered ? -4.2 + buttonRubble.rotate : hits >= 8 ? -1.4 : 0,
    1,
  );

  let statusLabel: string | null = null;
  let statusKey: DeskStatusKey | null = null;
  if (isShattered) {
    statusLabel = 'DESK SHATTERED · STILL QUITTING';
    statusKey = 'shattered';
  } else if (hits === SHATTER_HITS - 1) {
    statusLabel = 'CRITICAL CRACK · 1 HIT TO SHATTER';
    statusKey = 'critical';
  } else if (hits >= 7) {
    statusLabel = 'WOOD SPLINTERING · KEEP SLAMMING';
    statusKey = 'splintering';
  } else if (hits >= 4) {
    statusLabel = 'DESK CRACKED · COFFEE EVERYWHERE';
    statusKey = 'cracked';
  } else if (hits >= 2) {
    statusLabel = 'COFFEE SPILLED · SIGNAL SENT';
    statusKey = 'spilled';
  }

  return {
    hits,
    stage,
    isShattered,
    progress,
    shakeAmpPx,
    shakeRotDeg,
    shakeDurationMs,
    coffeeSpillLevel,
    mugCracked: hits >= 6,
    potCracked: hits >= 7,
    items: {
      monitor,
      monitorSticky,
      keyboard,
      mouse,
      coaster,
      mug,
      stickyNote,
      pen,
      notepad,
      loosePage,
      succulent,
      buttonHousing,
    },
    statusLabel,
    statusKey,
  };
}

/** Generate burst of transient flying particles for an impact event */
export function buildImpactParticles(hits: number, seq: number): ImpactParticle[] {
  if (hits <= 0 || seq <= 0) return [];
  const particles: ImpactParticle[] = [];
  const isShatterHit = hits === SHATTER_HITS;
  const isPostShatter = hits > SHATTER_HITS;

  // Deterministic pseudo-random helper keyed by seq + idx
  const prng = (idx: number) => {
    const x = Math.sin(seq * 127.1 + idx * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // 1. Coffee splash droplets from mug area (67, 219) on hits 1..6 and shatter
  if (hits <= 6 || isShatterHit) {
    const dropCount = isShatterHit ? 10 : Math.min(7, 3 + hits);
    for (let i = 0; i < dropCount; i++) {
      const angle = (i / dropCount) * Math.PI * 2 + prng(i + 1) * 0.7;
      const dist = (isShatterHit ? 48 : 22 + hits * 4) + prng(i + 20) * 32;
      particles.push({
        id: `c-${seq}-${i}`,
        kind: 'coffee',
        x: 72 + (prng(i + 40) - 0.5) * 18,
        y: 222 + (prng(i + 60) - 0.5) * 18,
        dx: +(Math.cos(angle) * dist).toFixed(1),
        dy: +(Math.sin(angle) * dist).toFixed(1),
        rot: Math.round(prng(i + 80) * 360),
        size: +(2.6 + prng(i + 90) * 3.4).toFixed(1),
        delayMs: Math.round(prng(i + 100) * 40),
      });
    }
  }

  // 2. Wood splinters & dust from button epicenter (230, 255) once cracking begins (hit 4+)
  if (hits >= 4) {
    const splinterCount = isShatterHit ? 22 : isPostShatter ? 6 : 4 + (hits - 4) * 2;
    for (let i = 0; i < splinterCount; i++) {
      const angle = (i / splinterCount) * Math.PI * 2 + (prng(i + 200) - 0.5) * 0.45;
      const dist = (isShatterHit ? 110 : 42 + (hits - 4) * 10) + prng(i + 220) * 65;
      particles.push({
        id: `s-${seq}-${i}`,
        kind: i % 3 === 0 ? 'dust' : 'splinter',
        x: IMPACT_CENTER[0] + (prng(i + 240) - 0.5) * 44,
        y: IMPACT_CENTER[1] + (prng(i + 260) - 0.5) * 44,
        dx: +(Math.cos(angle) * dist).toFixed(1),
        dy: +(Math.sin(angle) * dist).toFixed(1),
        rot: Math.round((prng(i + 280) - 0.5) * 520),
        size: +(isShatterHit ? 6 + prng(i + 300) * 9 : 4 + prng(i + 300) * 5).toFixed(1),
        delayMs: Math.round(prng(i + 320) * 55),
      });
    }
  }

  // 3. Ceramic mug shards + electrical USB sparks on shatter & post-shatter slams
  if (isShatterHit || isPostShatter) {
    const sparkCount = isShatterHit ? 10 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const angle = -Math.PI * 0.9 + prng(i + 400) * Math.PI * 1.8;
      const dist = 28 + prng(i + 420) * 54;
      particles.push({
        id: `k-${seq}-${i}`,
        kind: 'spark',
        x: 230 + (prng(i + 440) - 0.5) * 16,
        y: 162 + (prng(i + 460) - 0.5) * 12,
        dx: +(Math.cos(angle) * dist).toFixed(1),
        dy: +(Math.sin(angle) * dist).toFixed(1),
        rot: Math.round(prng(i + 480) * 180),
        size: +(3 + prng(i + 500) * 4).toFixed(1),
        delayMs: Math.round(prng(i + 520) * 80),
      });
    }
  }

  if (isShatterHit) {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + prng(i + 600) * 0.5;
      const dist = 34 + prng(i + 620) * 42;
      particles.push({
        id: `m-${seq}-${i}`,
        kind: 'ceramic',
        x: 78,
        y: 232,
        dx: +(Math.cos(angle) * dist).toFixed(1),
        dy: +(Math.sin(angle) * dist).toFixed(1),
        rot: Math.round((prng(i + 640) - 0.5) * 360),
        size: +(5 + prng(i + 660) * 5).toFixed(1),
        delayMs: Math.round(prng(i + 680) * 40),
      });
    }
  }

  return particles;
}
