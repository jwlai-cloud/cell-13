// Thirteenth_Room part (Haunting design, Component F). The hidden room above the roof that opens when a
// Level with `finale` is solved: gold walls, a warm lit window and a brass plate "13" painted on a canvas
// texture (never TextGeometry, no image file). `unfold(t)` opens it over UNFOLD_SECONDS; `open()` shows
// the end state at once (reduced motion, or a first render that is already solved). `close()` hides it.
// The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { createOutline, toonMaterial } from '../toon';
import { easeOutBack, easeOutCubic } from '../tween';
import { drawPlateBackground } from '../textures';
import { unfoldProgress } from '../finale';

export const PLATE_TEXT = '13';
const PLATE_FONT = "'IM Fell English', serif";
const PLATE_W = 256;
const PLATE_H = 128;

/** Room size in world units. The whole room, cornice included, is THIRTEENTH_HEIGHT tall. */
export const THIRTEENTH_WIDTH = 3.4;
export const THIRTEENTH_HEIGHT = 1.9;
const BODY_HEIGHT = 1.8;
const DEPTH = 1.2;
/** Warm light strength when fully open. */
export const THIRTEENTH_LIGHT = 2;

export type ThirteenthPart = {
  /** Show the room `elapsed` seconds into the unfold (0 hidden, UNFOLD_SECONDS or more fully open). */
  unfold(elapsed: number): void;
  /** Fully open at once. */
  open(): void;
  /** Hidden again. */
  close(): void;
  /** Where Guest number `index` of `count` stands once at the room (feet position, in the parent's frame). */
  guestAnchor(index: number, count?: number): THREE.Vector3;
  /** Unfold amount 0..1. */
  readonly amount: number;
  readonly visible: boolean;
  /** The text painted on the plate. */
  readonly plateText: string;
  /** Wall colour and the warm light, for tests. */
  readonly wallColor: number;
  readonly light: THREE.PointLight;
  readonly size: { width: number; height: number };
  readonly object: THREE.Group;
  dispose(): void;
};

export type ThirteenthOptions = {
  /** Bottom centre of the room in the parent's frame (it stands on top of the roof Sign). */
  base: THREE.Vector3;
};

function drawPlate(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  drawPlateBackground(ctx, canvas.width, canvas.height);
  ctx.fillStyle = '#3a2410';
  ctx.font = `400 ${Math.floor(canvas.height * 0.72)}px ${PLATE_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(PLATE_TEXT, canvas.width / 2, canvas.height / 2 + 4);
}

export function createThirteenthPart(parent: THREE.Object3D, options: ThirteenthOptions): ThirteenthPart {
  const { base } = options;
  const root = new THREE.Group();
  root.name = 'thirteenth-room';
  root.position.copy(base);
  root.visible = false;
  parent.add(root);
  // The room grows from its floor line: scale the inner group, not the root.
  const room = new THREE.Group();
  room.name = 'thirteenth-body';
  root.add(room);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, outline = 0): THREE.Mesh => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    room.add(m);
    if (outline > 0) createOutline(m, outline);
    return m;
  };

  const wallMat = track(toonMaterial(PALETTE.trimGold, { emissive: PALETTE.trimGold, emissiveIntensity: 0.35 }));
  const trimMat = track(toonMaterial(PALETTE.brassPlate, { emissive: PALETTE.litOrange, emissiveIntensity: 0.15 }));
  const body = addMesh(new THREE.BoxGeometry(THIRTEENTH_WIDTH, BODY_HEIGHT, DEPTH), wallMat, 0, BODY_HEIGHT / 2, 0, 0.03);
  body.name = 'thirteenth-walls';
  addMesh(new THREE.BoxGeometry(THIRTEENTH_WIDTH + 0.3, THIRTEENTH_HEIGHT - BODY_HEIGHT, DEPTH + 0.3), trimMat, 0, BODY_HEIGHT + (THIRTEENTH_HEIGHT - BODY_HEIGHT) / 2, 0, 0.02);

  // Warm lit window: a pale yellow pane in a brass frame, below the plate.
  const glowMat = track(new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false }));
  addMesh(new THREE.BoxGeometry(1.5, 0.84, 0.05), trimMat, 0, 0.62, DEPTH / 2 + 0.01);
  const glow = addMesh(new THREE.PlaneGeometry(1.34, 0.68), glowMat, 0, 0.62, DEPTH / 2 + 0.05);
  glow.name = 'thirteenth-window';

  // Brass plate "13" near the top of the front wall.
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_W;
  canvas.height = PLATE_H;
  drawPlate(canvas);
  const plateTex = new THREE.CanvasTexture(canvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(plateTex);
  const plateMat = track(new THREE.MeshBasicMaterial({ map: plateTex }));
  const plate = addMesh(new THREE.PlaneGeometry(1.0, 0.5), plateMat, 0, BODY_HEIGHT - 0.32, DEPTH / 2 + 0.04);
  plate.name = 'thirteenth-plate';

  const light = new THREE.PointLight(0xffd27a, 0, 9, 2);
  light.position.set(0, 1.0, 1.8);
  light.castShadow = false;
  root.add(light);

  let amount = 0;
  const apply = (a: number): void => {
    amount = a;
    root.visible = a > 0.001;
    const grow = Math.max(0.001, easeOutBack(a));
    room.scale.set(0.4 + 0.6 * easeOutCubic(a), grow, 1);
    light.intensity = THIRTEENTH_LIGHT * a;
  };
  apply(0);

  return {
    unfold(elapsed: number): void {
      apply(unfoldProgress(elapsed));
    },
    open(): void {
      apply(1);
    },
    close(): void {
      apply(0);
    },
    guestAnchor(index: number, count = 3): THREE.Vector3 {
      const n = Math.max(1, Math.trunc(count));
      const i = Math.min(n - 1, Math.max(0, Math.trunc(index)));
      return new THREE.Vector3(base.x + (i - (n - 1) / 2) * 0.95, base.y + 0.05, base.z + DEPTH / 2 + 0.8);
    },
    get amount(): number {
      return amount;
    },
    get visible(): boolean {
      return root.visible;
    },
    get plateText(): string {
      return PLATE_TEXT;
    },
    get wallColor(): number {
      return wallMat.color.getHex();
    },
    get light(): THREE.PointLight {
      return light;
    },
    get size(): { width: number; height: number } {
      return { width: THIRTEENTH_WIDTH, height: THIRTEENTH_HEIGHT };
    },
    get object(): THREE.Group {
      return root;
    },
    dispose(): void {
      parent.remove(root);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
