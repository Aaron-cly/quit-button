import { describe, expect, it } from 'vitest';
import {
  BUTTON_CAP_SHARDS,
  ENVELOPE_TIMINGS,
  computeEnvelopeLaunchOffset,
  getLetterPreviewExcerpt,
} from '../lib/envelopeSequence';

describe('envelopeSequence', () => {
  it('orders phase timings monotonically with a mash-protection grace window', () => {
    expect(ENVELOPE_TIMINGS.flyAtMs).toBeGreaterThan(0);
    expect(ENVELOPE_TIMINGS.openAtMs).toBeGreaterThan(ENVELOPE_TIMINGS.flyAtMs);
    expect(ENVELOPE_TIMINGS.emergeAtMs).toBeGreaterThan(ENVELOPE_TIMINGS.openAtMs);
    expect(ENVELOPE_TIMINGS.handoffAtMs).toBeGreaterThan(ENVELOPE_TIMINGS.emergeAtMs);
    expect(ENVELOPE_TIMINGS.completeAtMs).toBeGreaterThan(ENVELOPE_TIMINGS.handoffAtMs);
    expect(ENVELOPE_TIMINGS.skipGraceMs).toBeGreaterThan(ENVELOPE_TIMINGS.flyAtMs);
    expect(ENVELOPE_TIMINGS.skipGraceMs).toBeLessThan(ENVELOPE_TIMINGS.emergeAtMs);
  });

  it('defines 5 distinct button cap shards with radial outward burst vectors', () => {
    expect(BUTTON_CAP_SHARDS).toHaveLength(5);

    const ids = new Set(BUTTON_CAP_SHARDS.map((s) => s.id));
    expect(ids.size).toBe(5);

    for (const shard of BUTTON_CAP_SHARDS) {
      expect(shard.clipPath).toMatch(/^polygon\(/);
      const radialDistance = Math.hypot(shard.dx, shard.dy);
      expect(radialDistance).toBeGreaterThan(60);
      expect(Math.abs(shard.rotate)).toBeGreaterThan(15);
    }

    // Covers all 4 quadrants around the circular cap
    expect(BUTTON_CAP_SHARDS.some((s) => s.dx > 0 && s.dy < 0)).toBe(true);
    expect(BUTTON_CAP_SHARDS.some((s) => s.dx > 0 && s.dy > 0)).toBe(true);
    expect(BUTTON_CAP_SHARDS.some((s) => s.dx < 0 && s.dy > 0)).toBe(true);
    expect(BUTTON_CAP_SHARDS.some((s) => s.dx < 0 && s.dy < 0)).toBe(true);
  });

  it('computes accurate launch offsets from button socket to viewport center and clamps extremes', () => {
    // Desktop right-column socket position
    const desktop = computeEnvelopeLaunchOffset({ x: 860, y: 420 }, { width: 1200, height: 800 });
    expect(desktop).toEqual({ dx: 260, dy: 20 });

    // Mobile centered lower socket position
    const mobile = computeEnvelopeLaunchOffset({ x: 195, y: 470 }, { width: 390, height: 844 });
    expect(mobile).toEqual({ dx: 0, dy: 48 });

    // Extreme off-screen origin gets safely clamped within 44% of viewport
    const clamped = computeEnvelopeLaunchOffset({ x: 2400, y: -600 }, { width: 1000, height: 800 });
    expect(clamped).toEqual({ dx: 440, dy: -352 });

    // Null fallback launches cleanly from below center
    const fallback = computeEnvelopeLaunchOffset(null, { width: 1000, height: 800 });
    expect(fallback.dx).toBe(0);
    expect(fallback.dy).toBeGreaterThanOrEqual(70);
    expect(fallback.dy).toBeLessThanOrEqual(150);
  });

  it('formats short and long letter body previews cleanly without mid-word breaks', () => {
    const shortBody = 'Alex,\n\nMy last day is Friday.\n\n— Jordan';
    expect(getLetterPreviewExcerpt(shortBody, 160)).toBe('Alex,\nMy last day is Friday.\n— Jordan');

    const longBody = `Alex,

I am pulling the ejection handle. My last day is May 1. Spiritually I left the building three quarters ago and my body is finally catching up.

Please do not put fifteen minutes on my calendar to "unpack this." I am closing my laptop, muting Slack forever, and walking directly into the ocean.

— Jordan`;
    const excerpt = getLetterPreviewExcerpt(longBody, 120);
    expect(excerpt.length).toBeLessThanOrEqual(121);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt).not.toMatch(/\s…$/);
  });
});
