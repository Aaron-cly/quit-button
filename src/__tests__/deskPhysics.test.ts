import { describe, expect, it } from 'vitest';
import {
  BUTTON_CRACKS,
  BUTTON_LABEL_CHIPS,
  BUTTON_RIM_CHIPS,
  BUTTON_SCUFFS,
  BUTTON_WEAR_START_HITS,
  DESK_SLABS,
  FAULT_RAYS,
  HOUSING_SCARS,
  LOOSE_LEAVES,
  MAX_BUTTON_WEAR_HITS,
  POPPED_KEYCAPS,
  SHATTER_HITS,
  buildImpactParticles,
  computeButtonWearState,
  computeDeskVisualState,
  getCrackRayPath,
  getLooseLeafTransform,
  getPoppedKeycapTransform,
  getSlabTransform,
  getSoilCrumbOffset,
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

  it('keeps jostling every desk item on post-shatter hits well past hit 18', () => {
    const atShatter = computeDeskVisualState(SHATTER_HITS);
    const hit11 = computeDeskVisualState(SHATTER_HITS + 1);
    const hit12 = computeDeskVisualState(SHATTER_HITS + 2);
    const hit25 = computeDeskVisualState(25);
    const hit26 = computeDeskVisualState(26);
    const hit60 = computeDeskVisualState(60);
    const hit61 = computeDeskVisualState(61);

    const itemKeys = [
      'monitor',
      'monitorSticky',
      'keyboard',
      'mouse',
      'coaster',
      'mug',
      'stickyNote',
      'pen',
      'notepad',
      'loosePage',
      'succulent',
      'buttonHousing',
    ] as const;

    for (const key of itemKeys) {
      // Moves off the exact hit-10 shatter rest pose on hit 11
      expect(hit11.items[key]).not.toEqual(atShatter.items[key]);
      // Consecutive hits keep moving in x, y, and rotation even at 25->26 and 60->61
      expect(hit12.items[key]).not.toEqual(hit11.items[key]);
      expect(hit26.items[key].x).not.toBeCloseTo(hit25.items[key].x, 4);
      expect(hit26.items[key].y).not.toBeCloseTo(hit25.items[key].y, 4);
      expect(hit26.items[key].rotate).not.toBeCloseTo(hit25.items[key].rotate, 4);
      expect(hit61.items[key]).not.toEqual(hit60.items[key]);
    }
  });

  it('keeps post-shatter item displacements bounded even at high hit counts', () => {
    const baseline = computeDeskVisualState(SHATTER_HITS);
    for (const hits of [11, 20, 40, 60, 100, 250]) {
      const state = computeDeskVisualState(hits);
      expect(Math.abs(state.items.keyboard.x - baseline.items.keyboard.x)).toBeLessThanOrEqual(8);
      expect(Math.abs(state.items.keyboard.y - baseline.items.keyboard.y)).toBeLessThanOrEqual(6);
      expect(Math.abs(state.items.pen.x - baseline.items.pen.x)).toBeLessThanOrEqual(13);
      expect(Math.abs(state.items.pen.y - baseline.items.pen.y)).toBeLessThanOrEqual(11);
      expect(Math.abs(state.items.mug.x - baseline.items.mug.x)).toBeLessThanOrEqual(10);
      expect(Math.abs(state.items.loosePage.x - baseline.items.loosePage.x)).toBeLessThanOrEqual(14);
      expect(Math.abs(state.items.buttonHousing.x - baseline.items.buttonHousing.x)).toBeLessThanOrEqual(3);
      expect(Math.abs(state.items.buttonHousing.y - baseline.items.buttonHousing.y)).toBeLessThanOrEqual(2.5);
    }
  });

  it('shifts fractured slabs, popped keycaps, soil crumbs, and loose leaves on post-shatter hits', () => {
    const slab0 = DESK_SLABS[0];
    const slabAt10 = getSlabTransform(slab0, 0, SHATTER_HITS);
    expect(slabAt10).toEqual({
      x: slab0.shatterX,
      y: slab0.shatterY,
      rotate: slab0.shatterRotate,
      scale: slab0.shatterScale,
    });
    const slabAt11 = getSlabTransform(slab0, 0, SHATTER_HITS + 1);
    const slabAt40 = getSlabTransform(slab0, 0, 40);
    expect(slabAt11).not.toEqual(slabAt10);
    expect(slabAt40).not.toEqual(slabAt11);

    const key0 = POPPED_KEYCAPS[0];
    const keyAt10 = getPoppedKeycapTransform(key0, 0, SHATTER_HITS);
    expect(keyAt10).toEqual({ x: key0.x + 6, y: key0.y + 7, rotate: key0.rotate + 22 });
    const keyAt11 = getPoppedKeycapTransform(key0, 0, SHATTER_HITS + 1);
    const keyAt12 = getPoppedKeycapTransform(key0, 0, SHATTER_HITS + 2);
    expect(keyAt11).not.toEqual(keyAt10);
    expect(keyAt12).not.toEqual(keyAt11);

    const crumbAt10 = getSoilCrumbOffset(0, SHATTER_HITS);
    expect(crumbAt10).toEqual({ x: 12, y: 10 });
    expect(getSoilCrumbOffset(0, SHATTER_HITS + 1)).not.toEqual(crumbAt10);

    const leaf0 = LOOSE_LEAVES[0];
    const leafAt10 = getLooseLeafTransform(leaf0, 0, SHATTER_HITS);
    expect(leafAt10).toEqual({
      x: leaf0.x + 10,
      y: leaf0.y + 12,
      rotate: leaf0.rotate,
      scale: leaf0.scale,
    });
    expect(getLooseLeafTransform(leaf0, 0, SHATTER_HITS + 1)).not.toEqual(leafAt10);
  });

  it('keeps the quit button pristine through 10x and wears it progressively after 10x while keeping red vibrant', () => {
    for (const hits of [0, 1, 5, BUTTON_WEAR_START_HITS]) {
      const pristine = computeButtonWearState(hits, hits);
      expect(pristine.wearLevel).toBe(0);
      expect(pristine.depressPx).toBe(0);
      expect(pristine.lipLossPx).toBe(0);
      expect(pristine.scorchOpacity).toBe(0);
      expect(pristine.crackGlowOpacity).toBe(0);
      expect(pristine.capBrightness).toBe(1);
      expect(pristine.capSaturate).toBe(1);
      expect(pristine.glossOpacity).toBe(1);
      expect(pristine.labelOpacity).toBe(1);
      expect(pristine.ledFlickering).toBe(false);
      expect(BUTTON_SCUFFS.filter((s) => hits >= s.minHits)).toHaveLength(0);
      expect(BUTTON_CRACKS.filter((c) => hits >= c.minHits)).toHaveLength(0);
      expect(BUTTON_RIM_CHIPS.filter((c) => hits >= c.minHits)).toHaveLength(0);
      expect(BUTTON_LABEL_CHIPS.filter((c) => hits >= c.minHits)).toHaveLength(0);
      expect(HOUSING_SCARS.filter((s) => hits >= s.minHits)).toHaveLength(0);
    }

    // Every single hit from 11..100 strictly increases wearLevel and shifts strike point
    let prev = computeButtonWearState(BUTTON_WEAR_START_HITS, BUTTON_WEAR_START_HITS);
    for (let hits = BUTTON_WEAR_START_HITS + 1; hits <= MAX_BUTTON_WEAR_HITS; hits += 1) {
      const next = computeButtonWearState(hits, hits);
      expect(next.wearLevel).toBeGreaterThan(prev.wearLevel);
      expect(next.glossOpacity).toBeLessThanOrEqual(prev.glossOpacity);
      expect(next.depressPx).toBeGreaterThanOrEqual(prev.depressPx);
      expect(next.strikeX !== prev.strikeX || next.strikeY !== prev.strikeY).toBe(true);
      prev = next;
    }

    // Immediate visible wear starting at hit 11
    expect(BUTTON_SCUFFS.filter((s) => 11 >= s.minHits).length).toBeGreaterThan(0);

    // At 100x, button stays vibrant red while all marks are active and flicker is on
    const worn100 = computeButtonWearState(100, 100);
    expect(worn100.wearLevel).toBe(1);
    expect(worn100.capBrightness).toBeGreaterThanOrEqual(0.92);
    expect(worn100.capSaturate).toBeGreaterThanOrEqual(0.94);
    expect(worn100.glossOpacity).toBeGreaterThanOrEqual(0.5);
    expect(worn100.scorchOpacity).toBeLessThanOrEqual(0.2);
    expect(worn100.ledFlickering).toBe(true);
    expect(worn100.crackGlowOpacity).toBeGreaterThan(0.4);
    expect(BUTTON_CRACKS.every((c) => 100 >= c.minHits)).toBe(true);
    expect(BUTTON_RIM_CHIPS.every((c) => 100 >= c.minHits)).toBe(true);
    expect(BUTTON_LABEL_CHIPS.every((c) => 100 >= c.minHits)).toBe(true);
    expect(HOUSING_SCARS.every((s) => 100 >= s.minHits)).toBe(true);

    const extreme = computeButtonWearState(500, 500);
    expect(extreme.depressPx).toBeLessThanOrEqual(4.5);
    expect(extreme.labelOpacity).toBeGreaterThanOrEqual(0.78);
  });
});
