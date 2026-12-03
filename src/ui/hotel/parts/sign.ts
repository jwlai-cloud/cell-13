// Sign part (Mansion design, Component G; was the Spec 1 roof sign). The "CELL 13" plaque, the only title
// in the playing view: a dark wood board with a brass rim on the front of the Mansard, under the central
// Dormer, with amber letters painted on a CanvasTexture in the self-hosted heading font (never
// TextGeometry). It glows with a soft 4 second pulse (no flicker) and holds steady under reduced motion.
// The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { PALETTE, cssHex } from '../palette';
import { createOutline, toonMaterial } from '../toon';

export type SignPart = {
  /** Advance the pulse. `timeSec` is wall-clock seconds. Holds steady while reduced motion is on. */
  tick(timeSec: number, lightScale?: number): void;
  setReducedMotion(on: boolean): void;
  /** Dim the sign toward the haunted look. It stays readable: at k = 1 it is still at 40% brightness. */
  setHaunt(k: number): void;
  /** Current brightness multiplier, 0.75 to 1. Exposed for tests and for the Easter egg. */
  readonly brightness: number;
  dispose(): void;
};

export const SIGN_TEXT = 'CELL 13';
const SIGN_FONT = "'IM Fell English', serif";
const CANVAS_W = 512;
const CANVAS_H = 128;
/** Letter area size in world units (the board adds a rim around it). */
export const SIGN_WIDTH = 2.6;
export const SIGN_HEIGHT = 0.62;
/** Length of one glow pulse in seconds. */
export const SIGN_PULSE_SECONDS = 4;
/** Board and rim colours: dark wood and brass from the Palette. */
export const SIGN_BOARD_COLOR = PALETTE.woodDark;
export const SIGN_RIM_COLOR = PALETTE.brass;

/**
 * Brightness multiplier for the soft pulse: a slow sine, 4 s per cycle, always between 0.75 and 1.
 * It never drops fast, so it cannot read as a flicker.
 */
export function signBrightness(timeSec: number): number {
  return 0.875 + 0.125 * Math.sin((timeSec * 2 * Math.PI) / SIGN_PULSE_SECONDS);
}

function drawSign(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = cssHex(PALETTE.amber);
  ctx.font = `400 ${Math.floor(canvas.height * 0.72)}px ${SIGN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(SIGN_TEXT, canvas.width / 2, canvas.height / 2 + 4);
}

/** Place the sign centred at `position` (on the Mansard front). */
export function createSignPart(scene: THREE.Object3D, position: THREE.Vector3): SignPart {
  const group = new THREE.Group();
  group.name = 'sign';
  group.position.copy(position);
  // Tilted back a little, like a plaque leaning on the Mansard slope.
  group.rotation.x = -0.12;

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  drawSign(canvas);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // The font may load after the first paint; repaint once it is ready.
  let disposed = false;
  if (typeof document !== 'undefined' && document.fonts?.load) {
    document.fonts
      .load(`400 48px ${SIGN_FONT}`)
      .then(() => {
        if (disposed) return;
        drawSign(canvas);
        texture.needsUpdate = true;
      })
      .catch(() => undefined);
  }

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Dark wood board with a brass rim on four sides.
  const bw = SIGN_WIDTH + 0.3;
  const bh = SIGN_HEIGHT + 0.22;
  const boardGeo = new THREE.BoxGeometry(bw, bh, 0.1);
  const boardMat = toonMaterial(SIGN_BOARD_COLOR);
  geometries.push(boardGeo);
  materials.push(boardMat);
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.castShadow = false;
  createOutline(board, 0.03);
  group.add(board);

  const rimMat = toonMaterial(SIGN_RIM_COLOR, { emissive: SIGN_RIM_COLOR, emissiveIntensity: 0.25 });
  materials.push(rimMat);
  const T = 0.07;
  const frame: Array<[number, number, number, number]> = [
    [bw + T, T, 0, bh / 2],
    [bw + T, T, 0, -bh / 2],
    [T, bh + T, -bw / 2, 0],
    [T, bh + T, bw / 2, 0],
  ];
  for (const [w, h, x, y] of frame) {
    const g = new THREE.BoxGeometry(w, h, 0.14);
    geometries.push(g);
    const m = new THREE.Mesh(g, rimMat);
    m.position.set(x, y, 0.02);
    group.add(m);
  }
  // Two brass hanging rings at the top corners.
  const ringGeo = new THREE.TorusGeometry(0.08, 0.02, 6, 12);
  geometries.push(ringGeo);
  for (const sx of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, rimMat);
    ring.position.set((sx * bw) / 3, bh / 2 + 0.08, 0);
    group.add(ring);
  }

  const faceGeo = new THREE.PlaneGeometry(SIGN_WIDTH, SIGN_HEIGHT);
  const faceMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false });
  geometries.push(faceGeo);
  materials.push(faceMat);
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.z = 0.06;
  group.add(face);

  const glow = new THREE.PointLight(PALETTE.amber, 1.2, 6, 2);
  glow.position.set(0, 0, 0.8);
  group.add(glow);

  scene.add(group);

  let reducedMotion = false;
  let brightness = 1;
  let hauntDim = 1;
  let lastB = 1;
  const apply = (raw: number): void => {
    lastB = raw;
    const b = raw * hauntDim;
    brightness = b;
    faceMat.color.setScalar(b);
    rimMat.emissiveIntensity = 0.25 * b;
    glow.intensity = 1.2 * b;
  };
  // Glows from load: the first frame already uses the time-based value.
  apply(signBrightness(0));

  return {
    tick(timeSec: number, lightScale = 1): void {
      if (reducedMotion) return;
      apply(signBrightness(timeSec) * lightScale);
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) apply(1);
    },
    setHaunt(k: number): void {
      const c = Math.min(1, Math.max(0, Number.isFinite(k) ? k : 0));
      hauntDim = 1 - 0.6 * c;
      apply(reducedMotion ? 1 : lastB);
    },
    get brightness(): number {
      return brightness;
    },
    dispose(): void {
      disposed = true;
      scene.remove(group);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      texture.dispose();
      glow.dispose();
    },
  };
}
