import { describe, expect, it } from 'vitest';
import {
  BAY_BASE_Z,
  PITCH_X,
  PITCH_Y,
  PLINTH_HEIGHT,
  RAIL_HEIGHT,
  ROOM_FRONT_Z,
  ROOM_INNER_HEIGHT,
  arcFrontZ,
  countPeaks,
  mansionLayout,
  mansardFrontAt,
  signCentre,
  silhouetteTop,
  stairStep,
} from '../../../../../../src/ui/hotel/parts/shell/layout';
import { SLOT_INNER_HEIGHT, SLOT_PITCH_X, SLOT_PITCH_Y } from '../../../../../../src/ui/hotel/slots';
import { PLATE_HEIGHT, PLATE_Y, ROOM_DEPTH } from '../../../../../../src/ui/hotel/parts/room';

describe('Mansion layout constants (Mansion design, Component G)', () => {
  it('matches the Slot and Room sizes it mirrors (layout.ts may not import them)', () => {
    expect(PITCH_X).toBe(SLOT_PITCH_X);
    expect(PITCH_Y).toBe(SLOT_PITCH_Y);
    expect(ROOM_INNER_HEIGHT).toBe(SLOT_INNER_HEIGHT);
    expect(ROOM_FRONT_Z).toBe(ROOM_DEPTH / 2);
    expect(PLINTH_HEIGHT).toBe(1);
  });

  it('keeps the Balcony_Rail below every door plate', () => {
    // The plate bottom sits above the rail top with room to spare for a tier lean and the view from below.
    const plateBottom = PLATE_Y - PLATE_HEIGHT / 2 + ROOM_INNER_HEIGHT / 2;
    expect(plateBottom - RAIL_HEIGHT).toBeGreaterThanOrEqual(0.1);
  });
});

describe('mansionLayout for a 3 by 3 Grid (Mansion 3.3 to 3.7)', () => {
  const layout = mansionLayout(3, 3);

  it('has one Bay_Tier per floor, widest at the bottom: 10.4, 9.8, 9.2 with bulges 0.9, 0.75, 0.6', () => {
    expect(layout.tiers.map((t) => t.width)).toEqual([expect.closeTo(10.4, 9), expect.closeTo(9.8, 9), expect.closeTo(9.2, 9)]);
    expect(layout.tiers.map((t) => t.bulge)).toEqual([expect.closeTo(0.9, 9), expect.closeTo(0.75, 9), expect.closeTo(0.6, 9)]);
    expect(layout.tiers[0]!.width).toBeGreaterThan(layout.tiers[1]!.width);
    expect(layout.tiers[1]!.width).toBeGreaterThan(layout.tiers[2]!.width);
    // Every tier is wider than the room grid, so the Rooms stay inside the bays.
    for (const t of layout.tiers) expect(t.width).toBeGreaterThan(3 * PITCH_X);
  });

  it('leans every tier 0.5 to 2 degrees, each the other way from the tier below', () => {
    layout.tiers.forEach((t, i) => {
      expect(Math.abs(t.leanDeg)).toBeGreaterThanOrEqual(0.5);
      expect(Math.abs(t.leanDeg)).toBeLessThanOrEqual(2);
      if (i > 0) expect(Math.sign(t.leanDeg)).not.toBe(Math.sign(layout.tiers[i - 1]!.leanDeg));
    });
    expect(layout.tiers.map((t) => t.leanDeg)).toEqual([1.2, -0.8, 1.5]);
  });

  it('has a steep 2.6 high Mansard pulled in at the top', () => {
    expect(layout.mansard.height).toBe(2.6);
    expect(layout.mansard.baseY).toBe(3 * PITCH_Y);
    expect(layout.mansard.topWidth).toBeLessThan(layout.mansard.width);
    expect(layout.mansard.topFrontZ).toBeLessThan(layout.mansard.frontZ);
    expect(mansardFrontAt(layout, layout.mansard.baseY)).toBeCloseTo(layout.mansard.frontZ, 9);
  });

  it('has five Dormers of three sizes, the central one the largest (2.6 wide)', () => {
    expect(layout.dormers).toHaveLength(5);
    const widths = new Set(layout.dormers.map((d) => d.width));
    expect(widths.size).toBeGreaterThanOrEqual(2);
    expect([...widths].sort()).toEqual([1, 1.4, 2.6]);
    const central = layout.dormers.filter((d) => d.central);
    expect(central).toHaveLength(1);
    expect(central[0]!.width).toBe(2.6);
    expect(central[0]!.x).toBeCloseTo(layout.centreX, 9);
    // No two Dormers overlap sideways at the same height band.
    const sorted = [...layout.dormers].sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.x - sorted[i]!.width / 2).toBeGreaterThanOrEqual(sorted[i - 1]!.x + sorted[i - 1]!.width / 2 - 1e-9);
    }
  });

  it('puts the Sign on the Mansard front under the central Dormer', () => {
    const sign = signCentre(layout);
    const central = layout.dormers.find((d) => d.central)!;
    expect(sign.x).toBeCloseTo(layout.centreX, 9);
    expect(sign.y).toBeGreaterThan(layout.mansard.baseY);
    expect(sign.y + 0.45).toBeLessThan(central.y);
    expect(sign.z).toBeGreaterThan(mansardFrontAt(layout, sign.y));
  });

  it('has three Turrets (two on the Mansard corners, one capping the Side_Tower)', () => {
    expect(layout.turrets.length).toBeGreaterThanOrEqual(2);
    expect(layout.turrets.length).toBeLessThanOrEqual(3);
    const onTower = layout.turrets.filter((t) => t.x === layout.sideTower.x);
    expect(onTower).toHaveLength(1);
    expect(onTower[0]!.baseY).toBe(layout.sideTower.topY);
  });

  it('has two crooked Chimneys leaning 4 and -6 degrees', () => {
    expect(layout.chimneys.map((c) => c.leanDeg)).toEqual([4, -6]);
  });

  it('puts the Side_Tower on the left with windows over two floors, and the Staircase on the right to floor 2', () => {
    expect(layout.sideTower.side).toBe('left');
    expect(layout.sideTower.x).toBeLessThan(layout.gridLeft);
    expect(layout.sideTower.windowFloors).toBe(2);
    expect(layout.staircase.side).toBe('right');
    expect(layout.staircase.centreX).toBeGreaterThan(layout.gridRight);
    expect(layout.staircase.toFloor).toBe(1);
    // The steps climb from the ground to the floor of floor 2.
    const first = stairStep(layout, 0);
    const last = stairStep(layout, layout.staircase.steps - 1);
    expect(first.y).toBeGreaterThan(-PLINTH_HEIGHT);
    expect(last.y).toBeCloseTo(PITCH_Y, 9);
    for (let i = 1; i < layout.staircase.steps; i++) {
      expect(stairStep(layout, i).y).toBeGreaterThan(stairStep(layout, i - 1).y);
    }
    // The top step lands beside the building, clear of the Rooms of column C.
    expect(last.x).toBeGreaterThan(layout.gridRight - 0.2);
  });

  it('has an irregular outline with at least five separate peaks and no straight top edge', () => {
    const top = silhouetteTop(layout, 400);
    expect(countPeaks(top, 0.3)).toBeGreaterThanOrEqual(5);
    // No straight top: the highest point is held over less than a tenth of the width.
    const max = Math.max(...top);
    expect(top.filter((h) => h > max - 0.05).length).toBeLessThan(top.length / 10);
  });

  it('bulges each bay front forward from the base line, most in the middle', () => {
    for (const t of layout.tiers) {
      expect(arcFrontZ(t.width, t.bulge, 0)).toBeCloseTo(BAY_BASE_Z + t.bulge, 9);
      expect(arcFrontZ(t.width, t.bulge, t.width / 2)).toBeCloseTo(BAY_BASE_Z, 9);
      expect(arcFrontZ(t.width, t.bulge, t.width / 4)).toBeGreaterThan(BAY_BASE_Z);
      expect(arcFrontZ(t.width, t.bulge, t.width / 4)).toBeLessThan(BAY_BASE_Z + t.bulge);
    }
  });
});

describe('mansionLayout scaling (Sandbox and small Grids)', () => {
  it('scales the tiers with a 6 by 6 Sandbox and keeps every tier wider than the grid', () => {
    const big = mansionLayout(6, 6);
    expect(big.tiers).toHaveLength(6);
    for (let i = 1; i < 6; i++) expect(big.tiers[i]!.width).toBeLessThan(big.tiers[i - 1]!.width);
    for (const t of big.tiers) expect(t.width).toBeGreaterThan(6 * PITCH_X);
    expect(big.gridTop).toBe(6 * PITCH_Y);
    expect(big.dormers).toHaveLength(5);
    // A taller Grid gets a lower Mansard so the rooms keep their size on screen.
    expect(big.mansard.height).toBeLessThan(mansionLayout(3, 3).mansard.height);
    expect(countPeaks(silhouetteTop(big, 400), 0.3)).toBeGreaterThanOrEqual(5);
  });

  it('is deterministic and never fails for a 1 by 1 Grid', () => {
    expect(mansionLayout(3, 3)).toEqual(mansionLayout(3, 3));
    const one = mansionLayout(1, 1);
    expect(one.tiers).toHaveLength(1);
    expect(one.staircase.toFloor).toBe(0);
  });
});

describe('countPeaks', () => {
  it('counts separate bumps and ignores small ones', () => {
    expect(countPeaks([0, 1, 0, 1, 0], 0.5)).toBe(2);
    expect(countPeaks([0, 1, 0.9, 1, 0], 0.5)).toBe(1);
    expect(countPeaks([0, 2, 2, 2, 0], 0.5)).toBe(1); // a plateau is one peak
    expect(countPeaks([3, 3, 3, 3], 0.5)).toBe(1); // a flat top is one peak
    expect(countPeaks([], 0.5)).toBe(0);
  });
});
