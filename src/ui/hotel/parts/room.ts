// Room part (Charm design, "Rooms with Wallpaper and Props"). A small cutaway box (front wall missing)
// in rounded toon boxes, placed from its Slot. Each Room has a Wallpaper colour from the Palette and two
// or three Props, both chosen by a fixed function of the slot index (no randomness). Dusky but clearly
// visible while unlit; while lit the Wallpaper brightens and the lamp and candles glow (emissive only,
// no per-room point lights). The Cell name sits on a brass door plate on the front edge, drawn through a
// CanvasTexture in the self-hosted font (never TextGeometry).
// Reads only RoomSceneState (a type import) plus static geometry. It never creates a Guest.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { RoomSceneState } from '../../../scene/deriveSceneState';
import { PALETTE } from '../palette';
import { SLOT_INNER_HEIGHT, SLOT_PITCH_X, SLOT_PITCH_Y, slotWorldCenter } from '../slots';
import { createOutline, toonMaterial } from '../toon';
import { drawPlateBackground, makeGlowTexture } from '../textures';
import { createProp, type PropHandle, type PropKind } from './props';

export type RoomPart = {
  /** Apply the evaluated state: lit flag and Cell value. */
  update(state: RoomSceneState): void;
  /** Advance the cosmetic flicker. `timeSec` is wall-clock seconds. No-op while reduced motion is on. */
  tick(timeSec: number, lightScale?: number): void;
  setReducedMotion(on: boolean): void;
  /** World position of the Room's centre (used by the Hotel root to place Guests). */
  readonly position: THREE.Vector3;
  dispose(): void;
};

/** Room box size in world units, and spacing between Room slots. */
export const ROOM_WIDTH = 2.6;
export const ROOM_HEIGHT = SLOT_INNER_HEIGHT;
export const ROOM_DEPTH = 2.6;
export const ROOM_SPACING_X = SLOT_PITCH_X;
export const ROOM_SPACING_Y = SLOT_PITCH_Y;

/** Glow strength at value 1 (about 0.9) and at value 999 (2.0). */
export const GLOW_MIN = 0.8;
export const GLOW_MAX = 2;

/** World centre of a Room from its Level position. Floor 0 sits on the ground. */
export function roomWorldPosition(col: number, floor: number): THREE.Vector3 {
  return slotWorldCenter({ col, floor });
}

/**
 * Glow strength for a Cell value. 0 (or any non-positive value) is dark. Positive values grow
 * monotonically on a log curve, so the strength at 999 is more than twice the strength at 1.
 */
export function glowIntensity(value: number): number {
  if (!(value > 0)) return 0;
  const v = Math.min(value, 999);
  return GLOW_MIN + (GLOW_MAX - GLOW_MIN) * (Math.log(1 + v) / Math.log(1000));
}

/** Cosmetic flicker multiplier near 1. Deterministic (sum of sines), no randomness. */
export function flickerFactor(timeSec: number, phase: number): number {
  const t = timeSec + phase;
  return 1 + 0.06 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 17.9 + 1.7) + 0.03 * Math.sin(t * 3.1);
}

/** Blink cycle length in seconds and how long the eyes stay shut within it. */
export const BLINK_PERIOD = 3.4;
export const BLINK_CLOSED = 0.18;

/** Eye height scale: 1 open, 0.1 shut for a short moment each cycle. Deterministic. */
export function eyeOpenness(timeSec: number, phase: number): number {
  const t = (((timeSec + phase) % BLINK_PERIOD) + BLINK_PERIOD) % BLINK_PERIOD;
  return t < BLINK_CLOSED ? 0.1 : 1;
}

/** Wallpaper colours, all from the Palette. */
export const WALLPAPERS: readonly number[] = [
  PALETTE.wallPlum,
  PALETTE.wallTeal,
  PALETTE.candyPink,
  PALETTE.unlitDusk,
];

/** Fixed Prop sets (two or three Props each). Every set has a lamp or a table with candles to glow. */
export const PROP_SETS: readonly (readonly PropKind[])[] = [
  ['bed', 'lamp'],
  ['armchair', 'lamp', 'bookshelf'],
  ['piano', 'candleTable'],
  ['bathtub', 'lamp'],
  ['bookshelf', 'armchair', 'candleTable'],
  ['bed', 'bookshelf', 'lamp'],
  ['armchair', 'piano', 'lamp'],
  ['candleTable', 'bathtub'],
];

export type RoomVariant = { wallpaper: number; props: readonly PropKind[] };

/** Columns per row used to number Slots, so the index does not depend on the Grid size. */
export const SLOTS_PER_FLOOR = 6;

/** Slot index of a Slot: floor by floor from the ground, left to right. */
export function slotIndex(col: number, floor: number): number {
  return floor * SLOTS_PER_FLOOR + col;
}

/** Wallpaper and Props from a slot index. Deterministic (no randomness), so the same Slot always matches. */
export function variantForSlot(index: number): RoomVariant {
  const i = Math.abs(Math.trunc(index));
  const wallpaper = WALLPAPERS[(i + Math.floor(i / SLOTS_PER_FLOOR)) % WALLPAPERS.length]!;
  const props = PROP_SETS[(i * 3) % PROP_SETS.length]!;
  return { wallpaper, props };
}

/** The dusky colour a surface takes while unlit: its own colour pulled toward the Palette dusk. */
export function duskColor(color: number): THREE.Color {
  return new THREE.Color(color).lerp(new THREE.Color(PALETTE.unlitDusk), 0.45);
}

const LABEL_FONT = "'JetBrains Mono', monospace";
const PLATE_W = 256;
const PLATE_H = 80;

function drawLabel(canvas: HTMLCanvasElement, text: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  drawPlateBackground(ctx, w, h);
  // Dark engraved text on brass, like a room number on a hotel door.
  ctx.fillStyle = '#2a1a08';
  ctx.font = `700 ${Math.floor(h * 0.62)}px ${LABEL_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2);
}

export type RoomPartOptions = {
  /** The Cell name shown on the brass door plate, for example "B2". */
  cellName: string;
  /** Wallpaper and Props. The Hotel derives it from the slot with `variantForSlot`, so it is stable. */
  variant?: RoomVariant;
  /** An Empty_Slot: furnished and unlit, with a muted Cell address and no ghost eyes. */
  empty?: boolean;
};

export function createRoomPart(
  scene: THREE.Object3D,
  roomId: string,
  position: THREE.Vector3,
  options: RoomPartOptions,
): RoomPart {
  const group = new THREE.Group();
  group.name = `room:${roomId}`;
  group.position.copy(position);
  const variant = options.variant ?? variantForSlot(0);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const wallFull = new THREE.Color(variant.wallpaper);
  const wallDusk = duskColor(variant.wallpaper);
  const floorFull = new THREE.Color(PALETTE.trimGold);
  const floorDusk = duskColor(PALETTE.trimGold);

  // Wallpaper and floor are toon materials: the colour shows dusky while unlit and full while lit, with
  // an emissive lift of the same colour on top.
  const wallMat = track(toonMaterial(variant.wallpaper, { emissive: variant.wallpaper, emissiveIntensity: 0 }));
  const floorMat = track(toonMaterial(PALETTE.trimGold, { emissive: PALETTE.trimGold, emissiveIntensity: 0 }));
  const frameMat = track(toonMaterial(PALETTE.trimGold));
  const rugMat = track(toonMaterial(PALETTE.litPink));

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    outline = false,
  ): THREE.Mesh => {
    const radius = Math.min(0.04, w / 2.2, h / 2.2, d / 2.2);
    const g = new RoundedBoxGeometry(w, h, d, 2, radius);
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    if (outline) createOutline(m, 0.025);
    group.add(m);
    return m;
  };

  const t = 0.1;
  const hw = ROOM_WIDTH / 2;
  const hh = ROOM_HEIGHT / 2;
  const hd = ROOM_DEPTH / 2;
  const FY = -hh + t; // top of the floor
  addBox(ROOM_WIDTH, t, ROOM_DEPTH, 0, -hh + t / 2, 0, floorMat, true); // floor
  addBox(ROOM_WIDTH, ROOM_HEIGHT, t, 0, 0, -hd + t / 2, wallMat); // back wall (Wallpaper)
  addBox(t, ROOM_HEIGHT, ROOM_DEPTH, -hw + t / 2, 0, 0, wallMat); // left wall
  addBox(t, ROOM_HEIGHT, ROOM_DEPTH, hw - t / 2, 0, 0, wallMat); // right wall
  // Gold edge strips along the open front so the cutaway reads as a dollhouse.
  addBox(ROOM_WIDTH, 0.08, 0.08, 0, -hh + 0.04, hd, frameMat);
  addBox(ROOM_WIDTH, 0.08, 0.08, 0, hh - 0.04, hd, frameMat);
  addBox(0.08, ROOM_HEIGHT, 0.08, -hw + 0.04, 0, hd, frameMat);
  addBox(0.08, ROOM_HEIGHT, 0.08, hw - 0.04, 0, hd, frameMat);
  // Skirting board along the back wall.
  addBox(ROOM_WIDTH - 2 * t, 0.12, 0.05, 0, FY + 0.06, -hd + t + 0.025, frameMat);

  // Round rug under the Props.
  {
    const g = new THREE.CylinderGeometry(0.85, 0.85, 0.02, 28);
    geometries.push(g);
    const rug = new THREE.Mesh(g, rugMat);
    rug.position.set(0, FY + 0.01, 0.15);
    group.add(rug);
  }

  // Window on the back wall. Its emissive colour drives the bloom pass when the Room is lit.
  const windowMat = track(
    toonMaterial(PALETTE.skyBottom, { emissive: PALETTE.litOrange, emissiveIntensity: 0 }),
  );
  const windowGeo = new THREE.PlaneGeometry(0.7, 0.55);
  geometries.push(windowGeo);
  const windowMesh = new THREE.Mesh(windowGeo, windowMat);
  windowMesh.position.set(0, 0.55, -hd + t + 0.01);
  group.add(windowMesh);
  // Window frame bars (shape cue that this is a window, independent of colour).
  addBox(0.78, 0.05, 0.03, 0, 0.55, -hd + t + 0.03, frameMat);
  addBox(0.05, 0.62, 0.03, 0, 0.55, -hd + t + 0.03, frameMat);

  // ---- Props: two or three from the fixed table for this slot. ----
  const props: PropHandle[] = [];
  const count = variant.props.length;
  const layout =
    count === 3
      ? ([[-0.85, -0.05], [0, -0.55], [0.85, -0.05]] as const)
      : ([[-0.62, -0.1], [0.62, -0.1]] as const);
  const scale = count === 3 ? 0.75 : 0.9;
  variant.props.forEach((kind, i) => {
    const prop = createProp(kind);
    const [x, z] = layout[i]!;
    prop.object.position.set(x, FY, z);
    prop.object.scale.setScalar(scale);
    group.add(prop.object);
    props.push(prop);
  });
  const glowMats = props.flatMap((p) => p.glow);

  // Brass door plate on the front edge: the Cell name, like a room number.
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_W;
  canvas.height = PLATE_H;
  const labelTexture = new THREE.CanvasTexture(canvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  textures.push(labelTexture);
  const redraw = (): void => {
    drawLabel(canvas, options.cellName);
    labelTexture.needsUpdate = true;
  };
  redraw();
  // Redraw once the self-hosted font has loaded, so the first paint is not a fallback face.
  let disposed = false;
  if (typeof document !== 'undefined' && document.fonts) {
    void document.fonts
      .load(`700 64px ${LABEL_FONT}`)
      .then(() => {
        if (!disposed) redraw();
      })
      .catch(() => undefined);
  }
  addBox(0.98, 0.34, 0.05, 0, -hh + 0.24, hd + 0.03, frameMat); // plate rim
  const labelMat = track(new THREE.MeshBasicMaterial({ map: labelTexture, color: 0x8a8f9c }));
  const labelGeo = new THREE.PlaneGeometry(0.9, 0.28);
  geometries.push(labelGeo);
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.set(0, -hh + 0.24, hd + 0.06);
  group.add(label);

  // Warm spill: a soft additive glow over the open front (light leaking onto the facade) and, for the
  // ground floor, a pool on the ground in front of the building. No point lights are used.
  const glowTexture = makeGlowTexture();
  textures.push(glowTexture);
  const glowMat = track(
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: PALETTE.litOrange,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const spillGeo = new THREE.PlaneGeometry(4.4, 3.6);
  geometries.push(spillGeo);
  const spill = new THREE.Mesh(spillGeo, glowMat);
  spill.position.set(0, 0, hd + 0.2);
  spill.renderOrder = 5;
  group.add(spill);
  if (position.y < ROOM_SPACING_Y) {
    const fogGeo = new THREE.PlaneGeometry(5.5, 3.2);
    geometries.push(fogGeo);
    const pool = new THREE.Mesh(fogGeo, glowMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, -position.y + 0.18, hd + 1.1);
    pool.renderOrder = 5;
    group.add(pool);
  }

  // Eyes: two cyan dots that blink in the dark Room. Shown only while unlit, removed once lit.
  const eyes = new THREE.Group();
  eyes.name = `eyes:${roomId}`;
  eyes.visible = options.empty !== true;
  const eyeGeo = new THREE.SphereGeometry(0.1, 10, 8);
  geometries.push(eyeGeo);
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: PALETTE.ghostCyan, toneMapped: false }));
  eyeMat.color.multiplyScalar(2.2);
  for (const x of [-0.16, 0.16]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(x, -0.25, 0.45);
    eyes.add(eye);
  }
  group.add(eyes);

  scene.add(group);

  let baseIntensity = 0;
  let reducedMotion = false;
  let propsLit = -1;
  // Stable per-Room phase from the id, so neighbouring Rooms do not flicker in step.
  let phase = 0;
  for (let i = 0; i < roomId.length; i++) phase += roomId.charCodeAt(i) * (i + 1);

  const apply = (factor: number): void => {
    const lit = baseIntensity > 0;
    const k = Math.min(1, baseIntensity / GLOW_MAX);
    windowMat.emissiveIntensity = lit ? baseIntensity * 0.6 * factor : 0;
    // Wallpaper and floor: dusky tone while unlit, full colour plus an emissive lift while lit.
    wallMat.color.copy(lit ? wallFull : wallDusk);
    floorMat.color.copy(lit ? floorFull : floorDusk);
    wallMat.emissiveIntensity = lit ? (0.25 + 0.25 * k) * factor : 0;
    floorMat.emissiveIntensity = lit ? (0.15 + 0.15 * k) * factor : 0;
    for (const m of glowMats) {
      m.emissive.set(k > 0.5 ? PALETTE.litPink : PALETTE.litOrange);
      m.emissiveIntensity = lit ? (0.9 + 0.7 * k) * factor : 0;
    }
    glowMat.opacity = lit ? (0.2 + 0.25 * k) * factor : 0;
    labelMat.color.setScalar(lit ? 1 : options.empty ? 0.42 : 0.55);
    const amount = lit ? 1 : 0;
    if (amount !== propsLit) {
      propsLit = amount;
      for (const p of props) p.setLit(amount);
    }
  };
  apply(1);

  return {
    position: position.clone(),
    update(state: RoomSceneState): void {
      const lit = state.lit && state.value > 0;
      baseIntensity = lit ? glowIntensity(state.value) : 0;
      eyes.visible = !lit && options.empty !== true;
      apply(1);
    },
    tick(timeSec: number, lightScale = 1): void {
      if (reducedMotion) return;
      eyes.scale.y = eyeOpenness(timeSec, phase);
      if (baseIntensity === 0) return;
      apply(flickerFactor(timeSec, phase) * lightScale);
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) {
        eyes.scale.y = 1; // eyes stay open and still
        apply(1);
      }
    },
    dispose(): void {
      disposed = true;
      scene.remove(group);
      for (const p of props) p.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
    },
  };
}
