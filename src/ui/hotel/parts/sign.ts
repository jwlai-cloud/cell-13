// Sign part (design Component 13). The "CELL 13" roof sign, the only title of the Game: a gold-trimmed
// glowing panel. The text is painted on a CanvasTexture in the self-hosted heading font (never
// TextGeometry). It glows with a soft 4 second pulse (no flicker) and holds steady under reduced motion.
// The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { PALETTE } from '../palette';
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
/** Sign size in world units. */
export const SIGN_WIDTH = 3.2;
export const SIGN_HEIGHT = 0.8;
/** Length of one glow pulse in seconds. */
export const SIGN_PULSE_SECONDS = 4;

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
  ctx.fillStyle = '#fff3c4';
  ctx.font = `400 ${Math.floor(canvas.height * 0.7)}px ${SIGN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(SIGN_TEXT, canvas.width / 2, canvas.height / 2);
}

/** Place the sign centred at `position` (the middle of the roof line). */
export function createSignPart(scene: THREE.Object3D, position: THREE.Vector3): SignPart {
  const group = new THREE.Group();
  group.name = 'sign';
  group.position.copy(position);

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

  // Plum panel with a gold frame on four sides.
  const boardGeo = new THREE.BoxGeometry(SIGN_WIDTH + 0.3, SIGN_HEIGHT + 0.2, 0.08);
  const boardMat = toonMaterial(0x6b2f9a);
  geometries.push(boardGeo);
  materials.push(boardMat);
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.castShadow = true;
  createOutline(board, 0.03);
  group.add(board);

  const goldMat = toonMaterial(PALETTE.trimGold, { emissive: PALETTE.trimGold, emissiveIntensity: 0.35 });
  materials.push(goldMat);
  const bw = SIGN_WIDTH + 0.3;
  const bh = SIGN_HEIGHT + 0.2;
  const T = 0.07;
  const frame: Array<[number, number, number, number]> = [
    [bw + T, T, 0, bh / 2],
    [bw + T, T, 0, -bh / 2],
    [T, bh + T, -bw / 2, 0],
    [T, bh + T, bw / 2, 0],
  ];
  for (const [w, h, x, y] of frame) {
    const g = new THREE.BoxGeometry(w, h, 0.12);
    geometries.push(g);
    const m = new THREE.Mesh(g, goldMat);
    m.position.set(x, y, 0.02);
    group.add(m);
  }

  const faceGeo = new THREE.PlaneGeometry(SIGN_WIDTH, SIGN_HEIGHT);
  const faceMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false });
  geometries.push(faceGeo);
  materials.push(faceMat);
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.z = 0.06;
  group.add(face);

  const glow = new THREE.PointLight(PALETTE.litOrange, 1.2, 6, 2);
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
    goldMat.emissiveIntensity = 0.35 * b;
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
