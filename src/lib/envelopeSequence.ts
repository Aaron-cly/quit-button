export type EnvelopePhase = 'bursting' | 'flying' | 'opening' | 'emerging' | 'handoff';

export interface EnvelopeOrigin {
  x: number;
  y: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface EnvelopeLaunchOffset {
  dx: number;
  dy: number;
}

export interface ButtonCapShard {
  id: string;
  /** Seamless radial fracture wedge clipped from the circular button cap */
  clipPath: string;
  /** Outward radial burst displacement (px) */
  dx: number;
  dy: number;
  /** Spin rotation during ejection (deg) */
  rotate: number;
  /** Slight stagger so fracture feels organic (ms) */
  delayMs: number;
}

/**
 * Choreography schedule for the 40x button break-apart -> envelope fly-out ->
 * 3D flap open -> Level 4 letter emergence -> ResignationDrawer handoff.
 */
export const ENVELOPE_TIMINGS = {
  /** Envelope launches out of the broken socket just after cap shards split */
  flyAtMs: 140,
  /** Wax seal pops and 3D top flap swings open */
  openAtMs: 740,
  /** Live Level 4 resignation letter glides up out of the envelope pocket */
  emergeAtMs: 1260,
  /** ResignationDrawer opens underneath while overlay begins crossfading out */
  handoffAtMs: 1960,
  /** Overlay unmounts once crossfade into ResignationDrawer finishes */
  completeAtMs: 2240,
  /** Grace period ignoring stray rapid-mash backdrop clicks right after slam #40 */
  skipGraceMs: 800,
} as const;

/**
 * Five seamlessly tiled jagged fracture wedges of the red QUIT dome cap.
 * Shared vertices from center (50%, 50%) out to the perimeter ensure zero seams
 * at t=0 before blasting radially outward on slam #40.
 */
export const BUTTON_CAP_SHARDS: readonly ButtonCapShard[] = [
  {
    id: 'shard-top',
    clipPath: 'polygon(50% 50%, 36% 28%, 14% 0%, 86% 0%, 64% 26%)',
    dx: -6,
    dy: -102,
    rotate: -28,
    delayMs: 0,
  },
  {
    id: 'shard-upper-right',
    clipPath: 'polygon(50% 50%, 64% 26%, 86% 0%, 100% 0%, 100% 72%, 76% 58%)',
    dx: 98,
    dy: -50,
    rotate: 54,
    delayMs: 14,
  },
  {
    id: 'shard-bottom-right',
    clipPath: 'polygon(50% 50%, 76% 58%, 100% 72%, 100% 100%, 28% 100%, 42% 76%)',
    dx: 76,
    dy: 88,
    rotate: 42,
    delayMs: 24,
  },
  {
    id: 'shard-bottom-left',
    clipPath: 'polygon(50% 50%, 42% 76%, 28% 100%, 0% 100%, 0% 42%, 22% 54%)',
    dx: -88,
    dy: 74,
    rotate: -48,
    delayMs: 18,
  },
  {
    id: 'shard-upper-left',
    clipPath: 'polygon(50% 50%, 22% 54%, 0% 42%, 0% 0%, 14% 0%, 36% 28%)',
    dx: -100,
    dy: -58,
    rotate: -62,
    delayMs: 8,
  },
] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes the clamped px translation vector from viewport center to the
 * broken button socket so the envelope launches right out of #button-socket.
 */
export function computeEnvelopeLaunchOffset(
  origin: EnvelopeOrigin | null,
  viewport: ViewportSize,
): EnvelopeLaunchOffset {
  const safeW = Math.max(320, viewport.width);
  const safeH = Math.max(320, viewport.height);

  if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y)) {
    return {
      dx: 0,
      dy: Math.round(clamp(safeH * 0.16, 70, 150)),
    };
  }

  const maxX = Math.round(safeW * 0.44);
  const maxY = Math.round(safeH * 0.44);

  return {
    dx: Math.round(clamp(origin.x - safeW / 2, -maxX, maxX)),
    dy: Math.round(clamp(origin.y - safeH / 2, -maxY, maxY)),
  };
}

/**
 * Extracts a crisp, word-safe preview snippet of the rendered resignation body
 * for the stationery sheet emerging from the envelope at 40x.
 */
export function getLetterPreviewExcerpt(body: string, maxChars = 165): string {
  const normalized = body
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n');

  if (normalized.length <= maxChars) {
    return normalized;
  }

  const slice = normalized.slice(0, maxChars);
  const lastBreak = Math.max(slice.lastIndexOf(' '), slice.lastIndexOf('\n'));
  const cut = lastBreak >= Math.floor(maxChars * 0.65) ? slice.slice(0, lastBreak) : slice;
  return `${cut.replace(/[.,;:—–\-，。、；：！？…]+$/, '').trimEnd()}…`;
}
