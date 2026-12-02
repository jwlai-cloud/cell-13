// Sign part (design Component 13). The "CELL 13" roof sign, the only title of the Game. The text is
// painted on a CanvasTexture in the self-hosted heading font (never TextGeometry). It flickers from the
// first frame and holds steady under reduced motion. The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { PALETTE } from '../palette';

export type SignPart = {
  /** Advance the flicker. `timeSec` is wall-clock seconds. Holds steady while reduced motion is on. */
  tick(timeSec: number, lightScale?: number): void;
  setReducedMotion(on: boolean): void;
  /** Current brightness multiplier, 0.1 to 1. Exposed for tests and for the Easter egg later. */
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

/**
 * Brightness multiplier for the flicker, deterministic (sum of sines plus a periodic dropout).
 * Always in 0.1 to 1. It dips visibly every few seconds so the motion is noticeable well inside 5 s.
 */
export function signBrightness(timeSec: number): number {
  const wobble = 0.82 + 0.1 * Math.sin(timeSec * 9.1) + 0.06 * Math.sin(timeSec * 23.3 + 0.9);
  // A brief dropout 0.35 s long, once every 2.5 s, starting at 1 s.
  const phase = (timeSec + 1.5) % 2.5;
  const dropout = phase < 0.35 ? 0.15 + 0.5 * Math.abs(Math.sin(phase * 40)) : 1;
  return Math.min(1, Math.max(0.1, wobble * dropout));
}

function drawSign(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffd9a0';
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

  const boardGeo = new THREE.BoxGeometry(SIGN_WIDTH + 0.3, SIGN_HEIGHT + 0.2, 0.08);
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.9 });
  const board = new THREE.Mesh(boardGeo, boardMat);
  board.castShadow = true;
  group.add(board);

  const faceGeo = new THREE.PlaneGeometry(SIGN_WIDTH, SIGN_HEIGHT);
  const faceMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false });
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.z = 0.05;
  group.add(face);

  const glow = new THREE.PointLight(PALETTE.warmAmber, 1.2, 6, 2);
  glow.position.set(0, 0, 0.8);
  group.add(glow);

  scene.add(group);

  let reducedMotion = false;
  let brightness = 1;
  const apply = (b: number): void => {
    brightness = b;
    faceMat.color.setScalar(b);
    glow.intensity = 1.2 * b;
  };
  // Flicker from load: the first frame already uses the time-based value.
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
    get brightness(): number {
      return brightness;
    },
    dispose(): void {
      disposed = true;
      scene.remove(group);
      boardGeo.dispose();
      boardMat.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      texture.dispose();
      glow.dispose();
    },
  };
}
