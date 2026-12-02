// Room part (design Component 13a). A small cutaway box (front wall missing) placed from the Level's
// rooms[].position. Near-black and cold while unlit, warm flickering amber while lit. The Cell name is
// painted on the floor through a CanvasTexture in the self-hosted font (never TextGeometry).
// Reads only RoomSceneState (a type import) plus static geometry. It never creates a Guest.
import * as THREE from 'three';
import type { RoomSceneState } from '../../../scene/deriveSceneState';
import { PALETTE } from '../palette';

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
export const ROOM_HEIGHT = 2.2;
export const ROOM_DEPTH = 2.6;
export const ROOM_SPACING_X = 3.2;
export const ROOM_SPACING_Y = 2.6;

/** Lit light intensity at value 1 and at value 999 (point light, candela-like units). */
export const LIGHT_MIN = 0.8;
export const LIGHT_MAX = 6;

/** World centre of a Room from its Level position. Floor 0 sits on the ground. */
export function roomWorldPosition(col: number, floor: number): THREE.Vector3 {
  return new THREE.Vector3(col * ROOM_SPACING_X, floor * ROOM_SPACING_Y + ROOM_HEIGHT / 2, 0);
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

function drawLabel(canvas: HTMLCanvasElement, text: string, lit: boolean): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  // A pale, cool label stays readable on the near-black floor; it warms when the Room is lit.
  ctx.fillStyle = lit ? '#ffd9a0' : '#9fb4cf';
  ctx.font = `700 ${Math.floor(h * 0.55)}px ${LABEL_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
}

export type RoomPartOptions = {
  /** The Cell name painted on the floor, for example "B2". */
  cellName: string;
};

export function createRoomPart(
  scene: THREE.Scene,
  roomId: string,
  position: THREE.Vector3,
  options: RoomPartOptions,
): RoomPart {
  const group = new THREE.Group();
  group.name = `room:${roomId}`;
  group.position.copy(position);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const wallMat = track(
    new THREE.MeshStandardMaterial({ color: 0x24324a, emissive: 0x1a2a44, roughness: 0.95, metalness: 0 }),
  );
  const floorMat = track(
    new THREE.MeshStandardMaterial({ color: 0x16202e, emissive: 0x0e1828, roughness: 0.9, metalness: 0 }),
  );
  const frameMat = track(
    new THREE.MeshStandardMaterial({ color: PALETTE.brass, emissive: 0x3a2a14, roughness: 0.6, metalness: 0.3 }),
  );
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ): THREE.Mesh => {
    const g = new THREE.BoxGeometry(w, h, d);
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  const t = 0.1;
  const hw = ROOM_WIDTH / 2;
  const hh = ROOM_HEIGHT / 2;
  const hd = ROOM_DEPTH / 2;
  addBox(ROOM_WIDTH, t, ROOM_DEPTH, 0, -hh + t / 2, 0, floorMat); // floor
  addBox(ROOM_WIDTH, ROOM_HEIGHT, t, 0, 0, -hd + t / 2, wallMat); // back wall
  addBox(t, ROOM_HEIGHT, ROOM_DEPTH, -hw + t / 2, 0, 0, wallMat); // left wall
  addBox(t, ROOM_HEIGHT, ROOM_DEPTH, hw - t / 2, 0, 0, wallMat); // right wall
  // Brass edge strips along the open front so the cutaway reads as a dollhouse.
  addBox(ROOM_WIDTH, 0.08, 0.08, 0, -hh + 0.04, hd, frameMat);
  addBox(ROOM_WIDTH, 0.08, 0.08, 0, hh - 0.04, hd, frameMat);
  addBox(0.08, ROOM_HEIGHT, 0.08, -hw + 0.04, 0, hd, frameMat);
  addBox(0.08, ROOM_HEIGHT, 0.08, hw - 0.04, 0, hd, frameMat);

  // Window on the back wall. Its emissive colour drives the bloom pass when the Room is lit.
  const windowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0a0f16,
      emissive: new THREE.Color(PALETTE.warmAmber),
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

  // Floor label: the Cell name on a CanvasTexture, never TextGeometry.
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const labelTexture = new THREE.CanvasTexture(canvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  let isLit = false;
  const redraw = (): void => {
    drawLabel(canvas, options.cellName, isLit);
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
  const labelMat = track(
    new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthWrite: false }),
  );
  const labelGeo = new THREE.PlaneGeometry(1.2, 1.2);
  geometries.push(labelGeo);
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, -hh + t + 0.01, 0.3);
  group.add(label);

  // Warm light, off while unlit. No shadows: the moon is the only shadow-casting light.
  const light = new THREE.PointLight(PALETTE.warmAmber, 0, 9, 1.6);
  light.position.set(0, 0.4, 0.2);
  light.castShadow = false;
  group.add(light);

  // Eyes: two cyan dots that blink in the dark Room. Shown only while unlit, removed once lit.
  // Visible from the first frame, so they are on screen well within 5 seconds of load.
  const eyes = new THREE.Group();
  eyes.name = `eyes:${roomId}`;
  const eyeGeo = new THREE.SphereGeometry(0.1, 10, 8);
  geometries.push(eyeGeo);
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: PALETTE.ghostCyan }));
  for (const x of [-0.16, 0.16]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(x, -0.1, -hd + t + 0.5);
    eyes.add(eye);
  }
  group.add(eyes);

  scene.add(group);

  let baseIntensity = 0;
  let reducedMotion = false;
  // Stable per-Room phase from the id, so neighbouring Rooms do not flicker in step.
  let phase = 0;
  for (let i = 0; i < roomId.length; i++) phase += roomId.charCodeAt(i) * (i + 1);

  const apply = (factor: number): void => {
    light.intensity = baseIntensity * factor;
    windowMat.emissiveIntensity = baseIntensity > 0 ? baseIntensity * 0.6 * factor : 0;
  };

  return {
    position: position.clone(),
    update(state: RoomSceneState): void {
      const lit = state.lit && state.value > 0;
      baseIntensity = lit ? lightIntensityForValue(state.value) : 0;
      if (lit !== isLit) {
        isLit = lit;
        redraw();
      }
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
      labelTexture.dispose();
      light.dispose();
    },
  };
}
