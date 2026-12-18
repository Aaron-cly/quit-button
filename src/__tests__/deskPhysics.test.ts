import { describe, expect, it } from 'vitest';
import {
  DESK_SLABS,
  FAULT_RAYS,
  SHATTER_HITS,
  buildImpactParticles,
  computeDeskVisualState,
  getCrackRayPath,
} from '../lib/deskPhysics';

describe('deskPhysics', () => {
  it('starts completely intact at 0 hits with zero displacement', () => {
    const state = computeDeskVisualState(0);
    expect(state.stage).toBe('intact');
    expect(state.isShattered).toBe(false);
    expect(state.coffeeSpillLevel).toBe(0);
    expect(state.items.mug).toEqual({ x: 0, y: 0, rotate: 0 });
    expect(state.items.keyboard).toEqual({ x: 0, y: 0, rotate: 0 });
    expect(state.items.pen).toEqual({ x: 0, y: 0, rotate: 0 });
    expect(state.statusLabel).toBeNull();
  });

  it('escalates shake, coffee spill, item movement, and cracks until shatter', () => {
    const hit1 = computeDeskVisualState(1);
    const hit3 = computeDeskVisualState(3);
    const hit5 = computeDeskVisualState(5);
    const hit9 = computeDeskVisualState(SHATTER_HITS - 1);
    const shattered = computeDeskVisualState(SHATTER_HITS);

    expect(hit1.stage).toBe('rattled');
    expect(hit1.coffeeSpillLevel).toBeGreaterThan(0);
    expect(hit3.stage).toBe('spilled');
    expect(hit3.coffeeSpillLevel).toBeGreaterThan(hit1.coffeeSpillLevel);

    // Every click increases shake amplitude up to shatter
    expect(hit3.shakeAmpPx).toBeGreaterThan(hit1.shakeAmpPx);
    expect(hit5.shakeAmpPx).toBeGreaterThan(hit3.shakeAmpPx);
    expect(hit9.shakeAmpPx).toBeGreaterThan(hit5.shakeAmpPx);
    expect(shattered.shakeAmpPx).toBeGreaterThan(hit9.shakeAmpPx);

    // Items drift further away and pen rolls continuously
    expect(Math.abs(hit5.items.pen.y)).toBeGreaterThan(Math.abs(hit1.items.pen.y));
    expect(Math.abs(hit9.items.keyboard.x)).toBeGreaterThan(Math.abs(hit3.items.keyboard.x));
    expect(hit5.items.loosePage.visible).toBe(false);
    expect(hit9.items.loosePage.visible).toBe(true);

    // Shatter state
    expect(hit9.isShattered).toBe(false);
    expect(hit9.stage).toBe('critical');
    expect(shattered.isShattered).toBe(true);
    expect(shattered.stage).toBe('shattered');
    expect(shattered.mugCracked).toBe(true);
    expect(shattered.potCracked).toBe(true);
    expect(shattered.statusLabel).toContain('SHATTERED');
  });

  it('grows progressive crack paths and provides 8 closed shatter slabs', () => {
    expect(DESK_SLABS).toHaveLength(8);
    for (const slab of DESK_SLABS) {
      expect(slab.clipPathD.startsWith('M')).toBe(true);
      expect(slab.clipPathD.endsWith('Z')).toBe(true);
    }

    const ray0 = FAULT_RAYS[0];
    expect(getCrackRayPath(ray0, 3)).toBeNull();
    const pathAt4 = getCrackRayPath(ray0, 4);
    const pathAt8 = getCrackRayPath(ray0, 8);
    expect(pathAt4).not.toBeNull();
    expect(pathAt8).not.toBeNull();
    expect(pathAt8!.length).toBeGreaterThan(pathAt4!.length);
  });

  it('emits escalating coffee, splinter, ceramic, and spark particles', () => {
    const early = buildImpactParticles(1, 1);
    expect(early.some((p) => p.kind === 'coffee')).toBe(true);
    expect(early.some((p) => p.kind === 'splinter')).toBe(false);

    const cracked = buildImpactParticles(5, 5);
    expect(cracked.some((p) => p.kind === 'splinter')).toBe(true);

    const shatterBurst = buildImpactParticles(SHATTER_HITS, 10);
    expect(shatterBurst.some((p) => p.kind === 'splinter')).toBe(true);
    expect(shatterBurst.some((p) => p.kind === 'ceramic')).toBe(true);
    expect(shatterBurst.some((p) => p.kind === 'spark')).toBe(true);
    expect(shatterBurst.length).toBeGreaterThan(cracked.length);
  });
});
