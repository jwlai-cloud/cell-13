// Room part (design Component 13a). A small cutaway box (front wall missing) placed from the Level's
// rooms[].position, dressed with wallpaper, floor boards and a few box and cylinder props that vary by
// room. Near-black and cold while unlit, warm flickering amber while lit. The Cell name sits on a small
// brass door plate on the front edge, drawn through a CanvasTexture in the self-hosted font (never
// TextGeometry).
// Reads only RoomSceneState (a type import) plus static geometry. It never creates a Guest.
import * as THREE from 'three';
import type { RoomSceneState } from '../../../scene/deriveSceneState';
import { PALETTE } from '../palette';
import { SLOT_INNER_HEIGHT, SLOT_PITCH_X, SLOT_PITCH_Y, slotWorldCenter } from '../slots';
import {
  drawPlateBackground,
  makeFloorTexture,
  makeGlowTexture,
  makeWallpaperTexture,
} from '../textures';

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

/** Lit light intensity at value 1 and at value 999 (point light, candela-like units). */
export const LIGHT_MIN = 0.8;
export const LIGHT_MAX = 6;

/** World centre of a Room from its Level position. Floor 0 sits on the ground. */
export function roomWorldPosition(col: number, floor: number): THREE.Vector3 {
  return slotWorldCenter({ col, floor });
}

/**
 * Point light intensity for a Cell value. 0 (or any non-positive value) is dark. Positive values grow
 * monotonically on a log curve, so the intensity at 999 is about 5 times the intensity at 1.
 */
export function lightIntensityForValue(value: number): number {
  if (!(value > 0)) return 0;
  const v = Math.min(value, 999);
  return LIGHT_MIN + (LIGHT_MAX - LIGHT_MIN) * (Math.log(1 + v) / Math.log(1000));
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
  /** Picks the wallpaper and the props. Any integer; the Hotel derives it from the slot, so it is stable. */
  variant?: number;
  /** An Empty_Slot: furnished and unlit, with a muted Cell address and no ghost eyes. */
  empty?: boolean;
};

/** Number of distinct prop sets. */
export const ROOM_VARIANTS = 4;

/** Room variant from a slot, deterministic (no randomness). */
export function variantForSlot(col: number, floor: number): number {
  return (((col * 2 + floor * 3) % ROOM_VARIANTS) + ROOM_VARIANTS) % ROOM_VARIANTS;
}

export function createRoomPart(
  scene: THREE.Object3D,
  roomId: string,
  position: THREE.Vector3,
  options: RoomPartOptions,
): RoomPart {
  const group = new THREE.Group();
  group.name = `room:${roomId}`;
  group.position.copy(position);
  const variant = (((options.variant ?? 0) % ROOM_VARIANTS) + ROOM_VARIANTS) % ROOM_VARIANTS;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const wallpaper = makeWallpaperTexture(variant % 2 === 0 ? 'wine' : 'green');
  const boards = makeFloorTexture();
  textures.push(wallpaper, boards);

  // Wall and floor take their colour from canvas textures. `apply` dims them while unlit and lets the
  // wallpaper colour show (plus a warm emissive lift) while lit.
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: wallpaper,
      emissiveMap: wallpaper,
      emissive: new THREE.Color(0xffa060),
      emissiveIntensity: 0,
      color: 0x7a88a8,
      roughness: 0.95,
      metalness: 0,
    }),
  );
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: boards,
      emissiveMap: boards,
      emissive: new THREE.Color(0xffa060),
      emissiveIntensity: 0,
      color: 0x7a88a8,
      roughness: 0.8,
      metalness: 0,
    }),
  );
  const frameMat = track(
    new THREE.MeshStandardMaterial({ color: PALETTE.trimGold, emissive: 0x3a2a14, roughness: 0.6, metalness: 0.3 }),
  );
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.7 }));
  const fabricMat = track(
    new THREE.MeshStandardMaterial({ color: variant % 2 === 0 ? 0x2a4a58 : 0x6a3030, roughness: 0.95 }),
  );
  const linenMat = track(new THREE.MeshStandardMaterial({ color: 0xcfc6b0, roughness: 0.95 }));
  const rugMat = track(new THREE.MeshStandardMaterial({ color: variant < 2 ? 0x7a5a2a : 0x3a2a4a, roughness: 1 }));
  const paintMat = track(new THREE.MeshStandardMaterial({ color: 0x2a3b4a, roughness: 0.9 }));
  const paintMoonMat = track(new THREE.MeshStandardMaterial({ color: 0xd8e4f0, emissive: 0x303844, roughness: 0.9 }));
  // Lamp shade: its emissive switches on with the Room light.
  const shadeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8d4a8,
      emissive: new THREE.Color(PALETTE.litOrange),
      emissiveIntensity: 0,
      roughness: 0.9,
    }),
  );

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    parent: THREE.Object3D = group,
  ): THREE.Mesh => {
    const g = new THREE.BoxGeometry(w, h, d);
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const addCylinder = (
    rTop: number,
    rBottom: number,
    h: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const g = new THREE.CylinderGeometry(rTop, rBottom, h, 20);
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const t = 0.1;
  const hw = ROOM_WIDTH / 2;
  const hh = ROOM_HEIGHT / 2;
  const hd = ROOM_DEPTH / 2;
  const FY = -hh + t; // top of the floor
  addBox(ROOM_WIDTH, t, ROOM_DEPTH, 0, -hh + t / 2, 0, floorMat); // floor
  addBox(ROOM_WIDTH, ROOM_HEIGHT, t, 0, 0, -hd + t / 2, wallMat); // back wall
  addBox(t, ROOM_HEIGHT, ROOM_DEPTH, -hw + t / 2, 0, 0, wallMat); // left wall
  addBox(t, ROOM_HEIGHT, ROOM_DEPTH, hw - t / 2, 0, 0, wallMat); // right wall
  // Brass edge strips along the open front so the cutaway reads as a dollhouse.
  addBox(ROOM_WIDTH, 0.08, 0.08, 0, -hh + 0.04, hd, frameMat);
  addBox(ROOM_WIDTH, 0.08, 0.08, 0, hh - 0.04, hd, frameMat);
  addBox(0.08, ROOM_HEIGHT, 0.08, -hw + 0.04, 0, hd, frameMat);
  addBox(0.08, ROOM_HEIGHT, 0.08, hw - 0.04, 0, hd, frameMat);
  // Skirting board and crown moulding in brass-brown wood.
  addBox(ROOM_WIDTH - 2 * t, 0.14, 0.05, 0, FY + 0.07, -hd + t + 0.025, woodMat);
  addBox(ROOM_WIDTH - 2 * t, 0.1, 0.06, 0, hh - 0.05, -hd + t + 0.03, woodMat);

  // Window on the back wall. Its emissive colour drives the bloom pass when the Room is lit.
  const windowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0a0f16,
      emissive: new THREE.Color(PALETTE.litOrange),
      emissiveIntensity: 0,
      roughness: 0.4,
    }),
  );
  const windowGeo = new THREE.PlaneGeometry(0.9, 0.9);
  geometries.push(windowGeo);
  const windowMesh = new THREE.Mesh(windowGeo, windowMat);
  windowMesh.position.set(0, 0.2, -hd + t + 0.01);
  group.add(windowMesh);
  // Window cross bars (shape cue that this is a window, independent of colour).
  addBox(0.9, 0.04, 0.03, 0, 0.2, -hd + t + 0.03, frameMat);
  addBox(0.04, 0.9, 0.03, 0, 0.2, -hd + t + 0.03, frameMat);
  // Curtains either side of the window.
  addBox(0.2, 1.0, 0.05, -0.62, 0.2, -hd + t + 0.04, fabricMat);
  addBox(0.2, 1.0, 0.05, 0.62, 0.2, -hd + t + 0.04, fabricMat);

  // ---- Props. The set differs per variant so floors look different. ----
  const side = variant === 2 ? 1 : -1; // which side the bed or armchair stands on

  const addBed = (sx: number): void => {
    const x = sx * 0.82;
    addBox(0.7, 0.2, 1.5, x, FY + 0.2, -0.45, woodMat); // frame
    addBox(0.64, 0.16, 1.4, x, FY + 0.38, -0.45, fabricMat); // mattress and blanket
    addBox(0.5, 0.1, 0.3, x, FY + 0.5, -1.0, linenMat); // pillow
    addBox(0.72, 0.6, 0.08, x, FY + 0.5, -1.16, woodMat); // headboard
  };
  const addArmchair = (sx: number): void => {
    const x = sx * 0.85;
    addBox(0.6, 0.28, 0.6, x, FY + 0.24, 0.2, fabricMat); // seat
    addBox(0.12, 0.62, 0.6, x + sx * 0.24, FY + 0.5, 0.2, fabricMat); // back (against the wall side)
    addBox(0.6, 0.18, 0.1, x, FY + 0.4, 0.52, fabricMat); // arm
    addBox(0.6, 0.18, 0.1, x, FY + 0.4, -0.12, fabricMat); // arm
    for (const [fx, fz] of [[-0.24, -0.1], [0.24, -0.1], [-0.24, 0.5], [0.24, 0.5]] as const) {
      addBox(0.06, 0.1, 0.06, x + fx, FY + 0.05, fz, woodMat);
    }
  };
  const addSideTableWithLamp = (x: number, z: number): void => {
    addBox(0.44, 0.04, 0.44, x, FY + 0.5, z, woodMat); // top
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]] as const) {
      addBox(0.04, 0.48, 0.04, x + lx, FY + 0.24, z + lz, woodMat);
    }
    addCylinder(0.07, 0.09, 0.05, x, FY + 0.55, z, frameMat); // lamp base
    addCylinder(0.02, 0.02, 0.2, x, FY + 0.67, z, frameMat); // lamp stem
    addCylinder(0.1, 0.17, 0.2, x, FY + 0.84, z, shadeMat); // shade
  };
  const addPicture = (x: number, y: number): void => {
    addBox(0.6, 0.46, 0.04, x, y, -hd + t + 0.03, frameMat);
    addBox(0.5, 0.36, 0.05, x, y, -hd + t + 0.035, paintMat);
    const disc = addCylinder(0.07, 0.07, 0.06, x + 0.08, y + 0.07, -hd + t + 0.045, paintMoonMat);
    disc.rotation.x = Math.PI / 2;
  };
  const addWardrobe = (x: number): void => {
    addBox(0.6, 1.5, 0.5, x, FY + 0.75, -hd + t + 0.3, woodMat);
    addBox(0.02, 1.3, 0.02, x, FY + 0.75, -hd + t + 0.56, frameMat);
  };
  const addBookshelf = (x: number): void => {
    addBox(0.6, 1.4, 0.3, x, FY + 0.7, -hd + t + 0.2, woodMat);
    const spines = [0xa04030, 0x3a6a50, 0xc0a050, 0x405a8a];
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 4; k++) {
        addBox(0.1, 0.26, 0.2, x - 0.21 + k * 0.14, FY + 0.28 + row * 0.42, -hd + t + 0.3,
          track(new THREE.MeshStandardMaterial({ color: spines[(k + row) % 4]!, roughness: 0.9 })));
      }
    }
  };
  const addRug = (round: boolean): void => {
    if (round) addCylinder(0.8, 0.8, 0.02, 0, FY + 0.01, 0.1, rugMat);
    else addBox(1.4, 0.02, 1.0, 0, FY + 0.01, 0.1, rugMat);
  };

  if (variant === 0) {
    addBed(-1);
    addSideTableWithLamp(0.95, -0.9);
    addPicture(-0.82, 0.55);
    addRug(true);
  } else if (variant === 1) {
    addArmchair(1);
    addSideTableWithLamp(-0.95, -0.9);
    addPicture(0.82, 0.55);
    addRug(false);
  } else if (variant === 2) {
    addBed(1);
    addWardrobe(-0.9);
    addSideTableWithLamp(0.95, 0.95);
    addPicture(0.82, 0.55);
    addRug(true);
  } else {
    addArmchair(side);
    addBookshelf(0.9);
    addSideTableWithLamp(-0.95, -0.9);
    addPicture(-0.82, 0.55);
    addRug(false);
  }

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

  // Warm light, off while unlit. No shadows: the moon is the only shadow-casting light.
  const light = new THREE.PointLight(PALETTE.litOrange, 0, 9, 1.6);
  light.position.set(0, 0.4, 0.2);
  light.castShadow = false;
  group.add(light);

  // Warm spill: a soft additive glow over the open front (light leaking onto the facade) and, for the
  // ground floor, a pool on the fog in front of the building.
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
  // Visible from the first frame, so they are on screen well within 5 seconds of load.
  const eyes = new THREE.Group();
  eyes.name = `eyes:${roomId}`;
  eyes.visible = options.empty !== true;
  const eyeGeo = new THREE.SphereGeometry(0.1, 10, 8);
  geometries.push(eyeGeo);
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: PALETTE.ghostCyan, toneMapped: false }));
  // HDR-bright so bloom lifts them out of the dark Room. Low and forward so the 40 degree camera sees
  // them under the ceiling edge, and above the props.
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
  // Stable per-Room phase from the id, so neighbouring Rooms do not flicker in step.
  let phase = 0;
  for (let i = 0; i < roomId.length; i++) phase += roomId.charCodeAt(i) * (i + 1);

  const coldTint = new THREE.Color(0x7a88a8);
  const warmTint = new THREE.Color(0xe8d8d0);
  const tint = new THREE.Color();
  const apply = (factor: number): void => {
    light.intensity = baseIntensity * factor;
    windowMat.emissiveIntensity = baseIntensity > 0 ? baseIntensity * 0.6 * factor : 0;
    const k = Math.min(1, baseIntensity / LIGHT_MAX);
    const lit = baseIntensity > 0;
    // Wallpaper colour appears only when lit.
    tint.copy(coldTint).lerp(warmTint, lit ? 0.55 + 0.45 * k : 0);
    wallMat.color.copy(tint);
    floorMat.color.copy(tint);
    const lift = lit ? (0.3 + 0.25 * k) * factor : 0;
    wallMat.emissiveIntensity = lift;
    floorMat.emissiveIntensity = lift * 0.8;
    shadeMat.emissiveIntensity = lit ? (0.9 + 0.6 * k) * factor : 0;
    glowMat.opacity = lit ? (0.22 + 0.3 * k) * factor : 0;
    labelMat.color.setScalar(lit ? 1 : options.empty ? 0.42 : 0.55);
  };
  apply(1);

  return {
    position: position.clone(),
    update(state: RoomSceneState): void {
      const lit = state.lit && state.value > 0;
      baseIntensity = lit ? lightIntensityForValue(state.value) : 0;
      eyes.visible = !lit;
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
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const tex of textures) tex.dispose();
      light.dispose();
    },
  };
}
