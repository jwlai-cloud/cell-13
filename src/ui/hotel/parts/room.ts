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
import { DUSK_MIX, PALETTE, WARM_MIX } from '../palette';
import { SLOT_INNER_HEIGHT, SLOT_PITCH_X, SLOT_PITCH_Y, slotWorldCenter } from '../slots';
import { createOutline, toonMaterial } from '../toon';
import { drawPlateBackground, makeDamaskTexture, makeGlowTexture } from '../textures';
import { createProp, type PropHandle, type PropKind } from './props';
import { easeOutBack, easeOutCubic, springBounce } from '../tween';
import { archFrameGeometry, archRingGeometry } from './shell/arch';
import { fallbackProps, roomSetForSlot, roomSetItems, type RoomSetItem, type RoomSetKind } from './roomSet';
import type { ModelLibrary } from '../models/library';
import type { ModelRole } from '../models/manifest';
import { placeModel, type PlacedModel } from '../models/place';
import { createNeonOutline, type NeonMode, type NeonOutline } from './neon';

export type RoomPart = {
  /** Apply the evaluated state: lit flag and Cell value. */
  update(state: RoomSceneState): void;
  /** Advance the cosmetic flicker. `timeSec` is wall-clock seconds. No-op while reduced motion is on. */
  tick(timeSec: number, lightScale?: number): void;
  setReducedMotion(on: boolean): void;
  /** Squash-and-stretch bounce (valid value). Starts on the next tick. No-op under reduced motion. */
  bounce(): void;
  /** The lamp pops on (Room lights). Starts on the next tick. No-op under reduced motion. */
  popLamp(): void;
  /**
   * Haunted look. `k` (0..1) forces the lamp out: at 1 the Room shows its dusky unlit colours whatever its
   * value. `flicker` (0 for none, else 0.4..0.9) is the wall-light level of a Loop_Room. Cell values, `lit`
   * and the plate text are untouched.
   */
  setHaunted(k: number, flicker: number): void;
  /** Current haunt strength 0..1. */
  readonly hauntedK: number;
  /** Current wall-light flicker level (0 when none). */
  readonly wallLight: number;
  /** Lamp strength right now: the glow of the Room's lamp after the haunt override (0 when out). */
  readonly lampLevel: number;
  /** The Room's own amber point light, or null when the Room glows by emissive colour only (Sandbox). */
  readonly light: THREE.PointLight | null;
  /** World position of the Room's centre (used by the Hotel root to place Guests). */
  readonly position: THREE.Vector3;
  /**
   * Selected Cell: the thicker, brighter, pulsing Neon_Outline along the arch (Mansion 9.2). Works for
   * Empty_Slots too. It replaces the Spec 2 yellow selection frame.
   */
  setHighlight(on: boolean): void;
  /** True while the Slot is selected. */
  readonly highlighted: boolean;
  /** The Cell holds a value above 0: the valued Neon_Outline (never on an Empty_Slot). `update` sets it too. */
  setValued(on: boolean): void;
  /** A Loop_Room while haunted: the outline turns off unless the Slot is selected (Mansion 9.5). */
  setNeonSuppressed(on: boolean): void;
  /**
   * The Draft preview (Mansion 15.7): a faint outline and a faded value under the plate name, or null to
   * clear it. The real value, lamp and plate name are untouched.
   */
  setPreview(value: number | null): void;
  /** The preview value shown right now, or null. */
  readonly previewValue: number | null;
  /** The Neon_Outline shown right now. */
  readonly neon: NeonOutline;
  readonly neonMode: NeonMode;
  /**
   * Widen the Room to `slots` Slots (1 is the normal width). Eases over WIDEN_SECONDS; under reduced motion
   * the end state shows at once. Spreads the Props and moves the side walls, so nothing is stretched.
   */
  setWidthSlots(slots: number): void;
  /** The Slot count the Room is widening toward (or has reached). */
  readonly targetSlots: number;
  /** The animated Slot count right now (1 to targetSlots while widening). */
  readonly widthNow: number;
  /** World position of Seat `index` in the widened Room (the Room centre when it is one Slot wide). */
  seatPosition(index: number): THREE.Vector3;
  /** Hide or show the whole part (an Empty_Slot covered by a widened Room). */
  setHidden(on: boolean): void;
  readonly hidden: boolean;
  /** Invisible plane over the open front, used for pointer hover. `userData.cell` holds the Cell address. */
  readonly hit: THREE.Mesh;
  /** Width of the hole of the Arch_Opening right now (it follows a widening Room). */
  readonly archWidth: number;
  /**
   * Place the Room_Set again from `library` (models where the role loaded, Spec 2 primitive props for a
   * missing furniture role, nothing for a role with no prop). Null places primitive props only.
   */
  furnish(library: ModelLibrary | null): void;
  /** The furniture placed right now, in Room_Set order. */
  readonly furniture: readonly FurnitureItem[];
  /** The Room_Set this Room shows. */
  readonly roomSet: RoomSetKind;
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
/** Seconds the glow takes to ease to a new brightness, and the length of the bounce and the lamp pop. */
export const GLOW_EASE_SECONDS = 0.4;
export const BOUNCE_SECONDS = 0.5;
export const POP_SECONDS = 0.5;
/** Seconds a Room takes to widen to its span. */
export const WIDEN_SECONDS = 0.7;

/** World width of a Room that is `slots` Slots wide (slots 1 is ROOM_WIDTH). */
export function roomWidthForSlots(slots: number): number {
  return ROOM_WIDTH + (Math.max(1, slots) - 1) * ROOM_SPACING_X;
}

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

/** Wallpaper colours, all from the Palette: the wine reds of the Mansion (lit wallpaper is `wineLit`). */
export const WALLPAPERS: readonly number[] = [PALETTE.wineLit, PALETTE.wine];

/** Room point light (Mansion design H): amber, short reach, eased with the lamp and off with the haunt. */
export const ROOM_LIGHT_INTENSITY = 3.5;
export const ROOM_LIGHT_DISTANCE = 3.2;
export const ROOM_LIGHT_DECAY = 2;
/** Emissive lift on lit, non-glowing furniture, as a share of its own colour (play-test 16, item 4). */
export const FURNITURE_FILL = 0.3;
/** Red velvet curtains at the sides of the arch: width and inset from the Room edge. */
export const CURTAIN_WIDTH = 0.3;
export const CURTAIN_INSET = 0.22;

/**
 * A Room's look: its Wallpaper, its Room_Set and the Spec 2 primitive props that stand in for the set's
 * furniture while no Model_Library is placed (or for a missing role).
 */
export type RoomVariant = { wallpaper: number; set: RoomSetKind; props: readonly PropKind[] };

/** Columns per row used to number Slots, so the index does not depend on the Grid size. */
export const SLOTS_PER_FLOOR = 6;

/** Slot index of a Slot: floor by floor from the ground, left to right. */
export function slotIndex(col: number, floor: number): number {
  return floor * SLOTS_PER_FLOOR + col;
}

/**
 * Wallpaper and Room_Set from a slot index (and the Room's span: a widening Room is always the dining
 * room). Deterministic (no randomness), so the same Slot always matches.
 */
export function variantForSlot(index: number, span = 1): RoomVariant {
  const i = Math.abs(Math.trunc(index));
  const wallpaper = WALLPAPERS[(i + Math.floor(i / SLOTS_PER_FLOOR)) % WALLPAPERS.length]!;
  const set = roomSetForSlot(i, span);
  return { wallpaper, set, props: fallbackProps(set) };
}

/** One placed piece of a Room_Set: a model clone, or the primitive prop that stands in for it. */
export type FurnitureItem = {
  readonly role: ModelRole;
  /** True for a model from the Model_Library, false for a Spec 2 primitive prop. */
  readonly model: boolean;
  readonly object: THREE.Object3D;
  readonly item: RoomSetItem;
};

/** The dusky colour a surface takes while unlit: its own colour pulled well toward `unlitTeal`. */
export function duskColor(color: number): THREE.Color {
  return new THREE.Color(color).lerp(new THREE.Color(PALETTE.unlitTeal), DUSK_MIX);
}

/** The warm colour a surface takes while lit: its own colour warmed toward amber. */
export function litColor(color: number): THREE.Color {
  return new THREE.Color(color).lerp(new THREE.Color(PALETTE.amber), WARM_MIX);
}

/**
 * Text on a Room's brass door plate: the Cell name, plus its value while the Room is lit, so the
 * Player sees the numbers that flow along the Ribbons ("A1 4", "B2 20"). An Empty_Slot shows its name only.
 */
export function plateText(cellName: string, value: number, lit: boolean): string {
  return lit && value > 0 ? `${cellName}\u00b7${value}` : cellName;
}

const LABEL_FONT = "'JetBrains Mono', monospace";
const PLATE_W = 320;
const PLATE_H = 96;
/** Door plate size in world units (about 80 by 24 px at 1280 by 720). */
export const PLATE_WIDTH = 1.4;
export const PLATE_HEIGHT = 0.42;
/**
 * Height of the door plate centre in the Room's frame. It sits high enough above the floor that the low
 * Balcony_Rail in front of the floor never hides it, also when the camera looks up from below.
 */
export const PLATE_Y = -ROOM_HEIGHT / 2 + 0.54;

/** Arch_Opening sizes: frame width beside the opening, frame depth, and the height of the arch top. */
export const ARCH_FRAME = 0.18;
export const ARCH_DEPTH = 0.1;
export const ARCH_RISE = 0.7;

/** The arched hole of a Room `W` wide, in the Room's frame (the floor top up to just under the ceiling). */
export function archHole(W: number): { width: number; bottom: number; top: number; rise: number } {
  const hh = ROOM_HEIGHT / 2;
  return { width: W - 0.16, bottom: -hh + 0.1, top: hh - 0.06, rise: Math.min(ARCH_RISE, (W - 0.16) / 2) };
}

/** The faded second line on the door plate while a Draft would change the Cell (Mansion 15.7). */
export function platePreviewText(value: number | null): string | null {
  return value === null ? null : `\u2192 ${value}`;
}

function drawLabel(canvas: HTMLCanvasElement, text: string, preview: string | null = null): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  drawPlateBackground(ctx, w, h);
  // Dark engraved text on brass, like a room number on a hotel door. Longer text gets a smaller face.
  ctx.fillStyle = '#2a1a08';
  const size = Math.min(Math.floor(h * 0.66), Math.floor((w - 24) / (Math.max(1, text.length) * 0.62)));
  ctx.font = `700 ${size}px ${LABEL_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (preview === null) {
    ctx.fillText(text, w / 2, h / 2 + 2);
    return;
  }
  ctx.font = `700 ${Math.floor(size * 0.72)}px ${LABEL_FONT}`;
  ctx.fillText(text, w / 2, h * 0.32);
  ctx.globalAlpha = 0.55;
  ctx.font = `700 ${Math.floor(h * 0.36)}px ${LABEL_FONT}`;
  ctx.fillText(preview, w / 2, h * 0.74);
  ctx.globalAlpha = 1;
}

export type RoomPartOptions = {
  /** The Cell name shown on the brass door plate, for example "B2". */
  cellName: string;
  /** Wallpaper and Props. The Hotel derives it from the slot with `variantForSlot`, so it is stable. */
  variant?: RoomVariant;
  /** An Empty_Slot: furnished and unlit, with a muted Cell address and no ghost. */
  empty?: boolean;
  /**
   * Give the Room its own amber point light (Mansion 4.1, 4.2). The Hotel asks for it only in a Level with at
   * most nine Slots; the light is created here once and afterwards only its intensity changes.
   */
  pointLight?: boolean;
  /** The Model_Library to furnish from at once (the Hotel calls `furnish` again when it arrives later). */
  library?: ModelLibrary | null;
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

  const wallFull = litColor(variant.wallpaper);
  const wallDusk = duskColor(variant.wallpaper);
  const floorFull = litColor(PALETTE.woodDark);
  const floorDusk = duskColor(PALETTE.woodDark);
  const curtainFull = litColor(PALETTE.velvet);
  const curtainDusk = duskColor(PALETTE.velvet);

  // Wallpaper and floor are toon materials: the colour shows dusky while unlit and full while lit, with
  // an emissive lift of the same colour on top. The wallpaper carries a faint damask pattern.
  const damask = makeDamaskTexture();
  textures.push(damask);
  const wallMat = track(
    toonMaterial(variant.wallpaper, { emissive: variant.wallpaper, emissiveIntensity: 0, map: damask }),
  );
  const floorMat = track(toonMaterial(PALETTE.woodDark, { emissive: PALETTE.woodDark, emissiveIntensity: 0 }));
  const frameMat = track(toonMaterial(PALETTE.brass));
  const rugMat = track(toonMaterial(PALETTE.velvet));
  const curtainMat = track(
    toonMaterial(PALETTE.velvet, { emissive: PALETTE.velvet, emissiveIntensity: 0, side: THREE.DoubleSide }),
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    outline = false,
    parent: THREE.Object3D = group,
  ): THREE.Mesh => {
    const radius = Math.min(0.04, w / 2.2, h / 2.2, d / 2.2);
    const g = new RoundedBoxGeometry(w, h, d, 2, radius);
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    if (outline) createOutline(m, 0.025);
    parent.add(m);
    return m;
  };

  const t = 0.1;
  const hw = ROOM_WIDTH / 2;
  const hh = ROOM_HEIGHT / 2;
  const hd = ROOM_DEPTH / 2;
  const FY = -hh + t; // top of the floor
  // `shell` holds the parts that stretch sideways when the Room widens (floor, back wall, front strips,
  // skirting, rug). The side walls and the upright front strips move instead, so they keep their shape.
  const shell = new THREE.Group();
  shell.name = 'shell';
  group.add(shell);
  addBox(ROOM_WIDTH, t, ROOM_DEPTH, 0, -hh + t / 2, 0, floorMat, true, shell); // floor
  addBox(ROOM_WIDTH, ROOM_HEIGHT, t, 0, 0, -hd + t / 2, wallMat, false, shell); // back wall (Wallpaper)
  const sideWalls = [
    { mesh: addBox(t, ROOM_HEIGHT, ROOM_DEPTH, -hw + t / 2, 0, 0, wallMat), sign: -1, inset: t / 2 }, // left wall
    { mesh: addBox(t, ROOM_HEIGHT, ROOM_DEPTH, hw - t / 2, 0, 0, wallMat), sign: 1, inset: t / 2 }, // right wall
  ];
  // Skirting board along the back wall.
  addBox(ROOM_WIDTH - 2 * t, 0.12, 0.05, 0, FY + 0.06, -hd + t + 0.025, frameMat, false, shell);

  // Arch_Opening: a dark wood frame over the open front whose hole has a rounded arch top, with a brass
  // inner edge. It is rebuilt (not stretched) when the Room widens, so the arch keeps its shape.
  const archWoodMat = track(toonMaterial(PALETTE.woodDark));
  const archBrassMat = track(toonMaterial(PALETTE.brass));
  const arch = new THREE.Group();
  arch.name = 'arch-opening';
  arch.position.set(0, 0, hd);
  group.add(arch);
  const archMeshes: THREE.Mesh[] = [];
  let archBuiltWidth = -1;
  const buildArch = (W: number): void => {
    if (Math.abs(W - archBuiltWidth) < 0.02) return;
    archBuiltWidth = W;
    for (const m of archMeshes) {
      arch.remove(m);
      m.geometry.dispose();
    }
    archMeshes.length = 0;
    const hole = archHole(W);
    const frame = new THREE.Mesh(
      archFrameGeometry(W + ARCH_FRAME * 2, -hh - 0.02, hh + 0.14, hole, ARCH_DEPTH),
      archWoodMat,
    );
    frame.name = 'arch-frame';
    const ring = new THREE.Mesh(archRingGeometry(hole, 0.05, ARCH_DEPTH + 0.03), archBrassMat);
    ring.name = 'arch-brass';
    for (const m of [frame, ring]) {
      m.receiveShadow = true;
      arch.add(m);
      archMeshes.push(m);
    }
    // The Neon_Outline follows the brass edge of the hole, so it widens with the Room.
    neon?.setArch(neonArch(W));
  };
  // Neon_Outline just in front of the brass inner edge of the arch.
  const neonArch = (W: number) => {
    const hole = archHole(W);
    return { width: hole.width + 0.06, bottom: hole.bottom, top: hole.top + 0.03, rise: hole.rise + 0.03 };
  };
  let neon: NeonOutline | null = null;
  buildArch(ROOM_WIDTH);
  neon = createNeonOutline(arch, neonArch(ROOM_WIDTH));
  const neonPart: NeonOutline = neon;
  arch.getObjectByName('neon-outline')!.position.z = ARCH_DEPTH + 0.05;

  // Red velvet curtains: two softly folded cloth panels hanging just inside the arch at its sides. They
  // move out with the side walls when the Room widens, so they keep their shape.
  const curtains: Array<{ mesh: THREE.Mesh; sign: number }> = [];
  {
    const ch = ROOM_HEIGHT - 0.2;
    const g = new THREE.PlaneGeometry(CURTAIN_WIDTH, ch, 6, 4);
    const pos = g.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Folds across, and a gentle sweep toward the wall at the bottom (tied back).
      const fold = 0.04 * Math.sin((x / CURTAIN_WIDTH + 0.5) * Math.PI * 3);
      pos.setZ(i, fold);
      pos.setX(i, x * (0.75 + 0.25 * ((y + ch / 2) / ch)));
    }
    g.computeVertexNormals();
    geometries.push(g);
    for (const sign of [-1, 1]) {
      const m = new THREE.Mesh(g, curtainMat);
      m.name = 'curtain';
      m.position.set(sign * (hw - CURTAIN_INSET), 0.02, hd - 0.08);
      m.receiveShadow = true;
      group.add(m);
      curtains.push({ mesh: m, sign });
    }
  }

  // The Room's own amber point light (only when the Hotel asks for it). Created once; only its intensity
  // changes afterwards, so the light count of the scene never changes while a Level is played.
  let roomLight: THREE.PointLight | null = null;
  if (options.pointLight) {
    roomLight = new THREE.PointLight(PALETTE.amber, 0, ROOM_LIGHT_DISTANCE, ROOM_LIGHT_DECAY);
    roomLight.name = 'room-light';
    roomLight.position.set(0, 0.45, 0.25);
    roomLight.castShadow = false;
    group.add(roomLight);
  }

  // Round rug under the furniture (hidden when the Room_Set places a rug model).
  let rugMesh: THREE.Mesh | null = null;
  {
    const g = new THREE.CylinderGeometry(0.85, 0.85, 0.02, 28);
    geometries.push(g);
    const rug = new THREE.Mesh(g, rugMat);
    rug.name = 'rug';
    rug.position.set(0, FY + 0.01, 0.15);
    shell.add(rug);
    rugMesh = rug;
  }

  // Window on the back wall. Its emissive colour drives the bloom pass when the Room is lit.
  const windowMat = track(
    toonMaterial(PALETTE.nightHorizon, { emissive: PALETTE.amber, emissiveIntensity: 0 }),
  );
  // A light source: it may cross the bloom threshold, so it skips tone mapping (Mansion 4.4).
  windowMat.toneMapped = false;
  const windowGeo = new THREE.PlaneGeometry(0.7, 0.55);
  geometries.push(windowGeo);
  const windowMesh = new THREE.Mesh(windowGeo, windowMat);
  windowMesh.position.set(0, 0.55, -hd + t + 0.01);
  group.add(windowMesh);
  // Window frame bars (shape cue that this is a window, independent of colour).
  addBox(0.78, 0.05, 0.03, 0, 0.55, -hd + t + 0.03, frameMat);
  addBox(0.05, 0.62, 0.03, 0, 0.55, -hd + t + 0.03, frameMat);

  // ---- Furniture: the Room_Set of this Slot, placed from the Model_Library (or primitive props). ----
  // Each piece keeps its x as a share of the Room width, so a widening Room spreads it without stretching.
  type Placed = FurnitureItem & { unitX: number; prop: PropHandle | null; placed: PlacedModel | null; glow: THREE.MeshToonMaterial[] };
  let furniture: Placed[] = [];
  let canopyGeos: THREE.BufferGeometry[] = [];
  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'canopy';
  const canopyPostMat = track(toonMaterial(PALETTE.woodDark));
  let glowMats: THREE.MeshToonMaterial[] = [];
  let furnishedWith: ModelLibrary | null = options.library ?? null;
  const roomWidthNow = (): number => roomWidthForSlots(slotsNow);
  // Scale from the bounding box: to the item height, then smaller if it is wider or deeper than allowed.
  const fit = (object: THREE.Object3D, it: RoomSetItem): void => {
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    if (size.y < 1e-6) return;
    const c = Math.abs(Math.cos(it.rotY));
    const s = Math.abs(Math.sin(it.rotY));
    // Size along the Room's x and z after the turn (the box is measured before it).
    const across = size.x * c + size.z * s;
    const deep = size.x * s + size.z * c;
    const k = Math.min(1, it.maxWidth / Math.max(1e-6, across), it.maxDepth / Math.max(1e-6, deep));
    object.scale.multiplyScalar(k);
  };
  const buildCanopy = (object: THREE.Object3D): void => {
    // Four posts, a top frame and two red velvet drapes over the bed, all in code (Requirement 7.2).
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    box.applyMatrix4(inv);
    const top = FY + 1.45;
    const postH = top - FY;
    const post = new THREE.CylinderGeometry(0.035, 0.04, postH, 10);
    const rail = new THREE.CylinderGeometry(0.03, 0.03, 1, 8);
    canopyGeos.push(post, rail);
    for (const x of [box.min.x, box.max.x]) {
      for (const z of [box.min.z, box.max.z]) {
        const m = new THREE.Mesh(post, canopyPostMat);
        m.position.set(x, FY + postH / 2, z);
        canopyGroup.add(m);
      }
    }
    const w = box.max.x - box.min.x;
    const d = box.max.z - box.min.z;
    for (const [len, x, z, rotZ, rotX] of [
      [w, (box.min.x + box.max.x) / 2, box.min.z, Math.PI / 2, 0],
      [w, (box.min.x + box.max.x) / 2, box.max.z, Math.PI / 2, 0],
      [d, box.min.x, (box.min.z + box.max.z) / 2, 0, Math.PI / 2],
      [d, box.max.x, (box.min.z + box.max.z) / 2, 0, Math.PI / 2],
    ] as const) {
      const m = new THREE.Mesh(rail, canopyPostMat);
      m.scale.y = len;
      m.rotation.set(rotX, 0, rotZ);
      m.position.set(x, top, z);
      canopyGroup.add(m);
    }
    // Drapes: softly folded velvet panels tied back at the two front posts.
    const drapeH = postH - 0.1;
    const drape = new THREE.PlaneGeometry(Math.min(0.4, d * 0.5), drapeH, 4, 3);
    const pos = drape.attributes['position'] as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.03 * Math.sin((pos.getX(i) / 0.4 + 0.5) * Math.PI * 3));
    drape.computeVertexNormals();
    canopyGeos.push(drape);
    for (const x of [box.min.x + 0.02, box.max.x - 0.02]) {
      const m = new THREE.Mesh(drape, curtainMat);
      m.name = 'canopy-drape';
      m.rotation.y = Math.PI / 2;
      m.position.set(x, top - drapeH / 2, (box.min.z + box.max.z) / 2);
      canopyGroup.add(m);
    }
  };
  const clearFurniture = (): void => {
    for (const f of furniture) {
      f.prop?.dispose();
      f.placed?.dispose();
    }
    furniture = [];
    glowMats = [];
    for (const c of [...canopyGroup.children]) canopyGroup.remove(c);
    for (const g of canopyGeos) g.dispose();
    canopyGeos = [];
  };
  const furnish = (library: ModelLibrary | null): void => {
    clearFurniture();
    furnishedWith = library;
    const W = roomWidthForSlots(slotsTarget);
    for (const it of roomSetItems(variant.set, slotsTarget)) {
      const at = new THREE.Vector3(it.x, FY + it.y, it.z);
      const placed = library ? placeModel(library, it.role, { at, height: it.height, rotY: it.rotY }) : null;
      let prop: PropHandle | null = null;
      let object: THREE.Object3D;
      const glow: THREE.MeshToonMaterial[] = [];
      if (placed) {
        object = placed.object;
        if (it.glow) {
          for (const m of placed.materials) {
            m.emissive.set(PALETTE.amber);
            m.emissiveIntensity = 0;
            glow.push(m);
          }
        }
      } else if (it.fallback) {
        prop = createProp(it.fallback);
        object = prop.object;
        object.position.copy(at);
        object.rotation.y = it.rotY;
        // The prop stands 1 unit tall at most; scale it to the item height like a model.
        const box = new THREE.Box3().setFromObject(object);
        const h = box.max.y - box.min.y;
        if (h > 1e-6) object.scale.setScalar(it.height / h);
        glow.push(...prop.glow);
      } else {
        continue;
      }
      group.add(object);
      fit(object, it);
      if (it.canopy) buildCanopy(object);
      furniture.push({ role: it.role, model: placed !== null, object, item: it, unitX: it.x / W, prop, placed, glow });
      glowMats.push(...glow);
    }
    if (rugMesh) rugMesh.visible = !furniture.some((f) => f.role === 'rug' && f.model);
    spreadFurniture();
    propsLit = -1;
    apply(lastFactor);
  };
  const spreadFurniture = (): void => {
    const W = roomWidthNow();
    for (const f of furniture) f.object.position.x = f.unitX * W;
  };
  group.add(canopyGroup);

  // Brass door plate on the front edge: the Cell name, like a room number.
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_W;
  canvas.height = PLATE_H;
  const labelTexture = new THREE.CanvasTexture(canvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  textures.push(labelTexture);
  let plateShown = options.cellName;
  let previewValue: number | null = null;
  const redraw = (): void => {
    drawLabel(canvas, plateShown, platePreviewText(previewValue));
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
  addBox(PLATE_WIDTH + 0.08, PLATE_HEIGHT + 0.06, 0.05, 0, PLATE_Y, hd + ARCH_DEPTH + 0.06, frameMat); // plate rim
  const labelMat = track(new THREE.MeshBasicMaterial({ map: labelTexture, color: 0x8a8f9c }));
  const labelGeo = new THREE.PlaneGeometry(PLATE_WIDTH, PLATE_HEIGHT);
  geometries.push(labelGeo);
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.set(0, PLATE_Y, hd + ARCH_DEPTH + 0.09);
  group.add(label);

  // Warm spill: a soft additive glow over the open front (light leaking onto the facade) and, for the
  // ground floor, a pool on the ground in front of the building. No point lights are used.
  const glowTexture = makeGlowTexture();
  textures.push(glowTexture);
  const glowMat = track(
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: PALETTE.amber,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const wideGroup = new THREE.Group();
  wideGroup.name = 'wide';
  group.add(wideGroup);
  const spillGeo = new THREE.PlaneGeometry(4.4, 3.6);
  geometries.push(spillGeo);
  const spill = new THREE.Mesh(spillGeo, glowMat);
  spill.name = 'spill';
  spill.position.set(0, 0, hd + 0.2);
  spill.renderOrder = 5;
  wideGroup.add(spill);
  if (position.y < ROOM_SPACING_Y) {
    const fogGeo = new THREE.PlaneGeometry(5.5, 3.2);
    geometries.push(fogGeo);
    const pool = new THREE.Mesh(fogGeo, glowMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, -position.y + 0.18, hd + 1.1);
    pool.renderOrder = 5;
    wideGroup.add(pool);
  }

  scene.add(group);

  // Neon state: valued from the Cell value, selected from the Hotel, suppressed for a haunted Loop_Room.
  let highlighted = false;
  let valuedOn = false;
  let neonSuppressed = false;
  const applyNeon = (): void => {
    const mode: NeonMode = highlighted
      ? 'selected'
      : valuedOn && !neonSuppressed && !options.empty
        ? 'valued'
        : previewValue !== null && previewValue > 0
          ? 'preview'
          : 'off';
    neonPart.setMode(mode);
  };

  // Hover target: an invisible plane over the open front (raycasting ignores material visibility).
  const hitGeo = new THREE.PlaneGeometry(ROOM_WIDTH, ROOM_HEIGHT);
  geometries.push(hitGeo);
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hit = new THREE.Mesh(hitGeo, hitMat);
  hit.name = `slot-hit:${options.cellName}`;
  hit.userData['cell'] = options.cellName;
  hit.position.set(0, 0, hd);
  wideGroup.add(hit);

  // ---- Widening (Level 3): the Room grows to `span` Slots wide when its Cell holds a SUM. ----
  let slotsTarget = 1;
  let slotsNow = 1;
  let widen: { from: number; to: number; start: number | null } | null = null;
  const applyWidth = (slots: number): void => {
    slotsNow = slots;
    const W = roomWidthForSlots(slots);
    const f = W / ROOM_WIDTH;
    shell.scale.x = f;
    wideGroup.scale.x = f;
    for (const w of sideWalls) w.mesh.position.x = w.sign * (W / 2 - w.inset);
    for (const c of curtains) c.mesh.position.x = c.sign * (W / 2 - CURTAIN_INSET);
    // Spread the furniture over the wider floor (its own size is kept).
    spreadFurniture();
    buildArch(W);
  };

  let baseIntensity = 0;
  // Glow easing toward a new brightness while the Room stays lit. `start` is set on the first tick.
  let ease: { from: number; to: number; start: number | null } | null = null;
  let bounceAnim: { start: number | null } | null = null;
  let popAnim: { start: number | null } | null = null;
  let reducedMotion = false;
  let propsLit = -1;
  // Stable per-Room phase from the id, so neighbouring Rooms do not flicker in step.
  let phase = 0;
  for (let i = 0; i < roomId.length; i++) phase += roomId.charCodeAt(i) * (i + 1);

  // Haunted override: `hauntK` pulls every lamp out, `flickerLevel` is the Loop_Room wall light.
  let hauntK = 0;
  let flickerLevel = 0;
  let lampNow = 0;
  let lastFactor = 1;
  const apply = (factor: number): void => {
    lastFactor = factor;
    const lampOn = 1 - hauntK;
    const lit = baseIntensity > 0 && lampOn > 0;
    const k = Math.min(1, baseIntensity / GLOW_MAX);
    const f = factor * lampOn;
    lampNow = baseIntensity > 0 ? baseIntensity * lampOn : 0;
    windowMat.emissiveIntensity = lit ? baseIntensity * 0.6 * f : 0;
    // Wallpaper and floor: dusky tone while unlit, full colour plus an emissive lift while lit.
    if (baseIntensity > 0) {
      wallMat.color.copy(wallFull).lerp(wallDusk, hauntK);
      floorMat.color.copy(floorFull).lerp(floorDusk, hauntK);
      curtainMat.color.copy(curtainFull).lerp(curtainDusk, hauntK);
    } else {
      wallMat.color.copy(wallDusk);
      floorMat.color.copy(floorDusk);
      curtainMat.color.copy(curtainDusk);
    }
    curtainMat.emissiveIntensity = baseIntensity > 0 ? (0.15 + 0.1 * k) * f : 0;
    if (roomLight) roomLight.intensity = lit ? ROOM_LIGHT_INTENSITY * (0.6 + 0.4 * k) * f : 0;
    // A Loop_Room's wall light flickers at a fixed low level while haunted (never above 0.45 emissive).
    const wallFlicker = flickerLevel > 0 ? flickerLevel * 0.5 * hauntK : 0;
    // Kept low (task 10 screenshot fix) so the wine damask stays visible instead of washing to peach.
    wallMat.emissiveIntensity = (baseIntensity > 0 ? (0.14 + 0.1 * k) * f : 0) + wallFlicker;
    floorMat.emissiveIntensity = baseIntensity > 0 ? (0.1 + 0.08 * k) * f : 0;
    for (const m of glowMats) {
      m.emissive.set(k > 0.5 ? PALETTE.amberDeep : PALETTE.amber);
      m.emissiveIntensity = lit ? (0.9 + 0.7 * k) * f : 0;
    }
    glowMat.opacity = lit ? (0.08 + 0.07 * k) * f : 0;
    labelMat.color.setScalar(baseIntensity > 0 && lampOn > 0.5 ? 1 : options.empty ? 0.42 : 0.55);
    const amount = baseIntensity > 0 ? lampOn : 0;
    if (amount !== propsLit) {
      propsLit = amount;
      for (const f of furniture) {
        f.prop?.setLit(amount);
        f.placed?.setLit(amount);
        // Play-test 16, item 4: a soft self-lift so lit furniture reads against the wallpaper.
        if (f.placed && !f.item.glow) {
          for (const m of f.placed.materials) {
            m.emissive.copy(m.color);
            m.emissiveIntensity = FURNITURE_FILL * amount;
          }
        }
      }
    }
  };
  furnish(furnishedWith);

  return {
    position: position.clone(),
    setHaunted(k: number, flicker: number): void {
      const nextK = Math.min(1, Math.max(0, Number.isFinite(k) ? k : 0));
      const nextFlicker = Math.min(1, Math.max(0, Number.isFinite(flicker) ? flicker : 0));
      if (nextK === hauntK && nextFlicker === flickerLevel) return;
      hauntK = nextK;
      flickerLevel = nextFlicker;
      apply(lastFactor);
    },
    get hauntedK(): number {
      return hauntK;
    },
    get wallLight(): number {
      return flickerLevel;
    },
    get light(): THREE.PointLight | null {
      return roomLight;
    },
    get lampLevel(): number {
      return lampNow;
    },
    setHighlight(on: boolean): void {
      highlighted = on;
      applyNeon();
    },
    get highlighted(): boolean {
      return highlighted;
    },
    setValued(on: boolean): void {
      valuedOn = on;
      applyNeon();
    },
    setNeonSuppressed(on: boolean): void {
      neonSuppressed = on;
      applyNeon();
    },
    setPreview(value: number | null): void {
      if (value === previewValue) return;
      previewValue = value;
      applyNeon();
      redraw();
    },
    get previewValue(): number | null {
      return previewValue;
    },
    neon: neonPart,
    get neonMode(): NeonMode {
      return neonPart.mode;
    },
    hit,
    get archWidth(): number {
      return archHole(archBuiltWidth).width;
    },
    furnish(library: ModelLibrary | null): void {
      furnish(library);
    },
    get furniture(): readonly FurnitureItem[] {
      return furniture.map((f) => ({ role: f.role, model: f.model, object: f.object, item: f.item }));
    },
    roomSet: variant.set,
    setWidthSlots(slots: number): void {
      const next = Math.max(1, slots);
      if (next === slotsTarget) return;
      slotsTarget = next;
      // The dining set gets one table and chair per Seat of the new width.
      if (variant.set === 'dining') furnish(furnishedWith);
      if (reducedMotion) {
        widen = null;
        applyWidth(next);
      } else {
        widen = { from: slotsNow, to: next, start: null };
      }
    },
    get targetSlots(): number {
      return slotsTarget;
    },
    get widthNow(): number {
      return slotsNow;
    },
    seatPosition(index: number): THREE.Vector3 {
      const i = Math.max(0, Math.min(Math.round(index), Math.max(0, Math.round(slotsTarget) - 1)));
      return new THREE.Vector3(position.x + (i - (slotsTarget - 1) / 2) * ROOM_SPACING_X, position.y, position.z);
    },
    setHidden(on: boolean): void {
      group.visible = !on;
    },
    get hidden(): boolean {
      return !group.visible;
    },
    update(state: RoomSceneState): void {
      const lit = state.lit && state.value > 0;
      const target = lit ? glowIntensity(state.value) : 0;
      if (reducedMotion || baseIntensity === 0 || target === 0) {
        // Lighting up, going dark and reduced motion show the end state at once.
        ease = null;
        baseIntensity = target;
      } else if (target !== (ease ? ease.to : baseIntensity)) {
        ease = { from: baseIntensity, to: target, start: null };
      }
      apply(1);
      valuedOn = !options.empty && state.value > 0;
      applyNeon();
      const nextPlate = options.empty ? options.cellName : plateText(options.cellName, state.value, lit);
      if (nextPlate !== plateShown) {
        plateShown = nextPlate;
        redraw();
      }
    },
    bounce(): void {
      if (!reducedMotion) bounceAnim = { start: null };
    },
    popLamp(): void {
      if (!reducedMotion) popAnim = { start: null };
    },
    tick(timeSec: number, lightScale = 1): void {
      neonPart.tick(timeSec);
      if (reducedMotion) return;
      if (widen) {
        if (widen.start === null) widen.start = timeSec;
        const k = (timeSec - widen.start) / WIDEN_SECONDS;
        applyWidth(widen.from + (widen.to - widen.from) * easeOutCubic(k));
        if (k >= 1) widen = null;
      }
      if (ease) {
        if (ease.start === null) ease.start = timeSec;
        const k = (timeSec - ease.start) / GLOW_EASE_SECONDS;
        baseIntensity = ease.from + (ease.to - ease.from) * easeOutCubic(k);
        if (k >= 1) ease = null;
      }
      if (bounceAnim) {
        if (bounceAnim.start === null) bounceAnim.start = timeSec;
        const k = (timeSec - bounceAnim.start) / BOUNCE_SECONDS;
        if (k >= 1) {
          bounceAnim = null;
          group.scale.set(1, 1, 1);
        } else {
          const sy = 1 + springBounce(k) * 0.4;
          group.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
        }
      }
      if (popAnim) {
        if (popAnim.start === null) popAnim.start = timeSec;
        const k = (timeSec - popAnim.start) / POP_SECONDS;
        if (k >= 1) {
          popAnim = null;
          spill.scale.set(1, 1, 1);
        } else {
          spill.scale.setScalar(0.4 + 0.6 * easeOutBack(k));
        }
      }
      if (baseIntensity === 0) return;
      apply(flickerFactor(timeSec, phase) * lightScale);
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      neonPart.setReducedMotion(on);
      if (on) {
        if (ease) baseIntensity = ease.to;
        ease = null;
        bounceAnim = null;
        popAnim = null;
        if (widen || slotsNow !== slotsTarget) applyWidth(slotsTarget);
        widen = null;
        group.scale.set(1, 1, 1);
        spill.scale.set(1, 1, 1);
        apply(1);
      }
    },
    dispose(): void {
      disposed = true;
      scene.remove(group);
      clearFurniture();
      for (const m of archMeshes) m.geometry.dispose();
      neonPart.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
    },
  };
}
