// Mansion layout (Mansion design, Component G). PURE: no Three.js, no DOM, no value import from the rest
// of the UI. It turns a Grid size into the sizes and places of every Shell part (Bay_Tiers, Mansard,
// Dormers, Turrets, Chimneys, the Side_Tower and the Staircase), so the shape can be tested without WebGL.
// All values are in the building frame: x = 0 is the centre of column A, y = 0 is the floor of the ground
// floor (the top of the stone plinth) and z = 0 is the middle of the room depth.

/** Slot pitch and room sizes. They equal `slots.ts` and `room.ts` (a unit test checks it). */
export const PITCH_X = 3.0;
export const PITCH_Y = 2.5;
export const ROOM_INNER_HEIGHT = 2.1;
export const ROOM_FRONT_Z = 1.3;
/** Height of the stone plinth the whole building stands on. */
export const PLINTH_HEIGHT = 1.0;
/** z of the flat back of every Bay_Tier, and z of the ends of the bay front arc. */
export const BAY_BACK_Z = -1.5;
export const BAY_BASE_Z = ROOM_FRONT_Z + 0.05;
/** Height of the Balcony_Rail above its floor (kept low so it never hides a door plate). */
export const RAIL_HEIGHT = 0.2;

/** Leans of the Bay_Tiers from the ground up, in degrees. Each differs in sign from the one below. */
export const TIER_LEANS: readonly number[] = [1.2, -0.8, 1.5, -1.0, 1.3, -0.7];

export type TierLayout = {
  floor: number;
  /** Width of the tier at the ends of its front arc. */
  width: number;
  /** How far the middle of the front arc bulges in front of BAY_BASE_Z. */
  bulge: number;
  leanDeg: number;
  /** y of the floor of this tier (the top of its slab). */
  baseY: number;
};

export type MansardLayout = {
  baseY: number;
  height: number;
  /** Width at the base and at the top (the top is pulled in, like a bent box). */
  width: number;
  topWidth: number;
  /** z of the front face at the base and at the top; the back stays at BAY_BACK_Z. */
  frontZ: number;
  topFrontZ: number;
};

export type DormerLayout = {
  x: number;
  /** y of the bottom of the Dormer body. */
  y: number;
  width: number;
  height: number;
  central: boolean;
};

export type TurretLayout = {
  x: number;
  z: number;
  baseY: number;
  /** Height of the round body under the cone (0 for the cap on the Side_Tower). */
  bodyHeight: number;
  /** Total height from baseY to the cone tip (the finial adds FINIAL_HEIGHT above it). */
  height: number;
  radius: number;
};

export type ChimneyLayout = { x: number; z: number; baseY: number; height: number; leanDeg: number };

export type MansionLayout = {
  columns: number;
  floors: number;
  plinthHeight: number;
  /** x of the middle of the room grid, and its left and right edges. */
  centreX: number;
  gridLeft: number;
  gridRight: number;
  /** y of the top of the roof slab, where the Mansard starts. */
  gridTop: number;
  tiers: TierLayout[];
  mansard: MansardLayout;
  dormers: DormerLayout[];
  turrets: TurretLayout[];
  chimneys: ChimneyLayout[];
  sideTower: { side: 'left'; x: number; z: number; radius: number; topY: number; windowFloors: number };
  staircase: {
    side: 'right';
    /** y of the ground the steps start on (the foot of the plinth). */
    fromY: number;
    /** The floor index the steps lead to (1 is floor 2). */
    toFloor: number;
    radius: number;
    centreX: number;
    centreZ: number;
    steps: number;
  };
};

export const FINIAL_HEIGHT = 0.35;
const CHIMNEY_WIDTH = 0.6;
const STAIR_TO_FLOOR = 1;

/** z of the front arc of a tier `width` wide bulging `bulge`, at `dx` from the tier centre. */
export function arcFrontZ(width: number, bulge: number, dx: number): number {
  const h = width / 2;
  if (Math.abs(dx) >= h) return BAY_BASE_Z;
  if (bulge <= 0) return BAY_BASE_Z;
  const r = (h * h + bulge * bulge) / (2 * bulge);
  return BAY_BASE_Z + bulge - r + Math.sqrt(r * r - dx * dx);
}

export function mansionLayout(columns: number, floors: number): MansionLayout {
  const cols = Math.max(1, Math.trunc(columns));
  const rows = Math.max(1, Math.trunc(floors));
  const gridW = cols * PITCH_X;
  const gridLeft = -PITCH_X / 2;
  const gridRight = gridLeft + gridW;
  const centreX = (gridLeft + gridRight) / 2;
  const gridTop = rows * PITCH_Y;
  const steps = Math.max(1, rows - 1);

  // Stacked cake tiers: widest at the bottom, each a little narrower, leaning the other way.
  const tiers: TierLayout[] = [];
  for (let f = 0; f < rows; f++) {
    tiers.push({
      floor: f,
      width: gridW + 1.4 - (f * 1.2) / steps,
      bulge: 0.9 - (f * 0.3) / steps,
      leanDeg: TIER_LEANS[f % TIER_LEANS.length]!,
      baseY: f * PITCH_Y,
    });
  }
  const top = tiers[rows - 1]!;

  // A steep slate Mansard; a big Grid gets a lower one so the rooms keep their size on screen.
  const mansardH = rows <= 3 ? 2.6 : Math.max(1.4, 2.6 * (3 / rows));
  const mansardW = top.width + 0.4;
  const mansard: MansardLayout = {
    baseY: gridTop,
    height: mansardH,
    width: mansardW,
    topWidth: mansardW * 0.62,
    frontZ: BAY_BASE_Z + top.bulge * 0.5,
    topFrontZ: 0.4,
  };

  // Five Dormers of three sizes. The central one is the largest, its cap pokes above the ridge and it
  // hides the Thirteenth_Room behind its shutters; the others sit on the front slope below the ridge, on
  // either side of the Sign.
  const scale = Math.min(1, mansardH / 2.6);
  const ridge = gridTop + mansardH;
  const centralH = 1.5 * scale;
  const medH = 1.15 * scale;
  const smallH = 0.9 * scale;
  const dormers: DormerLayout[] = [
    { x: centreX, y: ridge - centralH - 0.05, width: 2.6, height: centralH, central: true },
    { x: centreX - mansardW * 0.234, y: gridTop + 0.5 * scale, width: 1.4, height: medH, central: false },
    { x: centreX + mansardW * 0.234, y: gridTop + 0.5 * scale, width: 1.4, height: medH, central: false },
    { x: centreX - mansardW * 0.365, y: gridTop + 0.35 * scale, width: 1.0, height: smallH, central: false },
    { x: centreX + mansardW * 0.365, y: gridTop + 0.35 * scale, width: 1.0, height: smallH, central: false },
  ];

  // The round Side_Tower on the left, with tall arched windows on every floor below the top one.
  const towerR = 1.15;
  const sideTower = {
    side: 'left' as const,
    x: centreX - tiers[0]!.width / 2 - 0.25,
    z: 0.2,
    radius: towerR,
    topY: (rows - 1) * PITCH_Y + 0.4,
    windowFloors: Math.max(1, rows - 1),
  };

  // Three Turrets: two on the Mansard corners and the conical cap of the Side_Tower.
  const cornerX = mansardW / 2 - 0.15;
  const turrets: TurretLayout[] = [
    { x: centreX - cornerX, z: mansard.frontZ - 0.35, baseY: gridTop, bodyHeight: 1.4 * scale + 0.2, height: 3.3 * scale + 0.3, radius: 0.55 },
    { x: centreX + cornerX, z: mansard.frontZ - 0.35, baseY: gridTop, bodyHeight: 1.1 * scale + 0.2, height: 2.9 * scale + 0.3, radius: 0.5 },
    { x: sideTower.x, z: sideTower.z, baseY: sideTower.topY, bodyHeight: 0.25, height: 2.3, radius: towerR + 0.12 },
  ];

  // Two crooked Chimneys behind the ridge, leaning opposite ways.
  const chimneys: ChimneyLayout[] = [
    { x: centreX - mansardW * 0.2, z: -0.7, baseY: gridTop + mansardH - 0.3, height: 1.4, leanDeg: 4 },
    { x: centreX + mansardW * 0.19, z: -0.7, baseY: gridTop + mansardH - 0.3, height: 1.2, leanDeg: -6 },
  ];

  const staircase = {
    side: 'right' as const,
    fromY: -PLINTH_HEIGHT,
    toFloor: Math.min(STAIR_TO_FLOOR, rows - 1),
    radius: 1.25,
    centreX: gridRight + 1.2,
    centreZ: 0.6,
    steps: 14,
  };

  return {
    columns: cols,
    floors: rows,
    plinthHeight: PLINTH_HEIGHT,
    centreX,
    gridLeft,
    gridRight,
    gridTop,
    tiers,
    mansard,
    dormers,
    turrets,
    chimneys,
    sideTower,
    staircase,
  };
}

/** Height of the gable (or round cap) above a Dormer body. The central Dormer has a low round cap. */
export function dormerCapHeight(w: number, central = false): number {
  return central ? 0.55 : w * 0.32;
}

/** z of the Mansard front face at height `y` (it slopes back from the base to the ridge). */
export function mansardFrontAt(layout: MansionLayout, y: number): number {
  const m = layout.mansard;
  const u = Math.min(1, Math.max(0, (y - m.baseY) / m.height));
  return m.frontZ + (m.topFrontZ - m.frontZ) * u;
}

/** Centre of the "CELL 13" Sign on the Mansard front, under the central Dormer. */
export function signCentre(layout: MansionLayout): { x: number; y: number; z: number } {
  const y = layout.mansard.baseY + 0.5 * Math.min(1, layout.mansard.height / 2.6) + 0.02;
  return { x: layout.centreX, y, z: mansardFrontAt(layout, y) + 0.16 };
}

/** The highest point of the Mansion at `x`, or 0 where nothing stands (the ground in front of the sky). */
export function silhouetteAt(layout: MansionLayout, x: number): number {
  let h = 0;
  const cx = layout.centreX;
  for (const t of layout.tiers) {
    if (Math.abs(x - cx) <= t.width / 2) h = Math.max(h, t.baseY + PITCH_Y);
  }
  const m = layout.mansard;
  const dx = Math.abs(x - cx);
  if (dx <= m.topWidth / 2) h = Math.max(h, m.baseY + m.height);
  else if (dx <= m.width / 2) {
    const u = (m.width / 2 - dx) / ((m.width - m.topWidth) / 2);
    h = Math.max(h, m.baseY + m.height * u);
  }
  for (const d of layout.dormers) {
    const ddx = Math.abs(x - d.x);
    if (ddx <= d.width / 2) h = Math.max(h, d.y + d.height + dormerCapHeight(d.width, d.central) * (1 - ddx / (d.width / 2)));
  }
  for (const t of layout.turrets) {
    const tdx = Math.abs(x - t.x);
    if (tdx <= t.radius) {
      const cone = t.height - t.bodyHeight;
      let top = t.baseY + t.bodyHeight + cone * (1 - tdx / t.radius);
      if (tdx <= 0.05) top += FINIAL_HEIGHT;
      h = Math.max(h, top);
    }
  }
  for (const c of layout.chimneys) {
    const shift = Math.sin((c.leanDeg * Math.PI) / 180) * c.height * -1;
    if (Math.abs(x - (c.x + shift / 2)) <= CHIMNEY_WIDTH / 2) h = Math.max(h, c.baseY + c.height);
  }
  const s = layout.sideTower;
  if (Math.abs(x - s.x) <= s.radius) h = Math.max(h, s.topY);
  const st = layout.staircase;
  if (x >= st.centreX - st.radius && x <= st.centreX + st.radius + 0.5) {
    h = Math.max(h, (st.toFloor * PITCH_Y) / 2 + 0.9);
  }
  return h;
}

/** Leftmost and rightmost x of the Mansion silhouette. */
export function silhouetteExtent(layout: MansionLayout): { min: number; max: number } {
  const s = layout.sideTower;
  const st = layout.staircase;
  return { min: s.x - s.radius - 0.2, max: st.centreX + st.radius + 0.7 };
}

/** The top edge of the Mansion against the sky at `samples` evenly spaced x across its full width. */
export function silhouetteTop(layout: MansionLayout, samples: number): number[] {
  const n = Math.max(2, Math.trunc(samples));
  const { min, max } = silhouetteExtent(layout);
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(silhouetteAt(layout, min + ((max - min) * i) / (n - 1)));
  return out;
}

/**
 * Number of separate peaks in a height profile. A peak is a run of equal heights higher than both its
 * neighbours (the ends count as ground at 0), and it counts only when its prominence (its height above
 * the higher of the two lowest points between it and the next higher ground on each side) is at least
 * `minProminence`.
 */
export function countPeaks(heights: readonly number[], minProminence: number): number {
  const runs: number[] = [];
  for (const h of heights) if (runs.length === 0 || runs[runs.length - 1] !== h) runs.push(h);
  const v = [0, ...runs, 0];
  let count = 0;
  for (let i = 1; i < v.length - 1; i++) {
    const h = v[i]!;
    if (!(h > v[i - 1]! && h > v[i + 1]!)) continue;
    // Equal heights: a peak gives way to an equal one on its left, so twin peaks with a shallow saddle
    // count once.
    let leftMin = h;
    for (let j = i - 1; j >= 0; j--) {
      if (v[j]! >= h) break;
      leftMin = Math.min(leftMin, v[j]!);
    }
    let rightMin = h;
    for (let j = i + 1; j < v.length; j++) {
      if (v[j]! > h) break;
      rightMin = Math.min(rightMin, v[j]!);
    }
    if (h - Math.max(leftMin, rightMin) >= minProminence) count++;
  }
  return count;
}

/** Where step `i` of the Staircase sits (centre of its tread top), sweeping round from the ground up. */
export function stairStep(layout: MansionLayout, i: number): { x: number; y: number; z: number; angle: number } {
  const st = layout.staircase;
  const n = st.steps;
  const k = Math.min(n - 1, Math.max(0, i));
  const topY = st.toFloor * PITCH_Y;
  const rise = (topY - st.fromY) / n;
  // From the right-back on the ground, round the front, up to the side wall at floor 2.
  const start = (100 * Math.PI) / 180;
  const end = (-60 * Math.PI) / 180;
  const a = start + ((end - start) * (k + 0.5)) / n;
  return {
    x: st.centreX + st.radius * Math.sin(a),
    y: st.fromY + rise * (k + 1),
    z: st.centreZ + st.radius * Math.cos(a),
    angle: a,
  };
}
