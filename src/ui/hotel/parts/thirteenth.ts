// Thirteenth_Room part (Haunting design, Component F; moved into the central Dormer in Mansion task 2).
// The hidden room behind two wooden shutters in the large central Dormer. When a Level with `finale` is
// solved, `unfold(t)` swings the shutters open over UNFOLD_SECONDS while the gold room behind them, its warm
// light and the brass "13" plate fade in. `open()` shows the end state at once (reduced motion, or a first
// render that is already solved) and `close()` shuts it again. The plate text is painted on a canvas
// texture (never TextGeometry, no image file). The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { toonMaterial } from '../toon';
import { easeOutCubic } from '../tween';
import { drawPlateBackground } from '../textures';
import { unfoldProgress } from '../finale';

export const PLATE_TEXT = '13';
const PLATE_FONT = "'IM Fell English', serif";
const PLATE_W = 256;
const PLATE_H = 128;

/** Size of the Dormer opening the room fills, in world units. */
export const THIRTEENTH_WIDTH = 2.2;
export const THIRTEENTH_HEIGHT = 1.25;
/** Depth of the room behind the shutters. */
const DEPTH = 0.8;
/** Warm light strength when fully open (play-test 16, item 3: brighter so the room reads at once). */
export const THIRTEENTH_LIGHT = 4.5;
/** The gold room grows to this size when fully open, so it stands out on the roof. */
export const THIRTEENTH_SCALE = 1.2;
/** Plate size in world units: big enough that "13" reads at 1280 by 720. */
export const PLATE_SIZE = { width: 1.2, height: 0.6 } as const;
/** How far each shutter swings open, in radians (a little past square). */
export const SHUTTER_OPEN_ANGLE = (105 * Math.PI) / 180;

export type ThirteenthPart = {
  /** Show the room `elapsed` seconds into the unfold (0 closed, UNFOLD_SECONDS or more fully open). */
  unfold(elapsed: number): void;
  /** Fully open at once. */
  open(): void;
  /** Shutters closed and the room dark again. */
  close(): void;
  /** Where Guest number `index` of `count` stands once at the room (feet position, in the parent's frame). */
  guestAnchor(index: number, count?: number): THREE.Vector3;
  /** Unfold amount 0..1. */
  readonly amount: number;
  /** True while the room behind the shutters shows (the shutters are open at least a crack). */
  readonly visible: boolean;
  /** Current swing of the left shutter in radians (0 closed). */
  readonly shutterAngle: number;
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
  /** Bottom centre of the Dormer opening on its front plane, in the parent's frame. */
  base: THREE.Vector3;
  /** Opening size (defaults to THIRTEENTH_WIDTH by THIRTEENTH_HEIGHT). */
  width?: number;
  height?: number;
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
  const W = options.width ?? THIRTEENTH_WIDTH;
  const H = options.height ?? THIRTEENTH_HEIGHT;
  const root = new THREE.Group();
  root.name = 'thirteenth-room';
  root.position.copy(base);
  parent.add(root);
  // The gold room behind the shutters: hidden while they are shut.
  const room = new THREE.Group();
  room.name = 'thirteenth-body';
  room.visible = false;
  root.add(room);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, into: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh => {
    geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    into.add(m);
    return m;
  };

  // Gold walls: back and sides of the little room, set into the Dormer.
  const wallMat = track(toonMaterial(PALETTE.gold, { emissive: PALETTE.gold, emissiveIntensity: 0.8, transparent: true, opacity: 0 }));
  const back = addMesh(new THREE.PlaneGeometry(W, H), wallMat, room, 0, H / 2, -DEPTH);
  back.name = 'thirteenth-walls';
  for (const s of [-1, 1]) {
    const side = addMesh(new THREE.PlaneGeometry(DEPTH, H), wallMat, room, (s * W) / 2, H / 2, -DEPTH / 2);
    side.rotation.y = -s * (Math.PI / 2);
  }
  // A warm lit window on the back wall.
  const glowMat = track(new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false, transparent: true, opacity: 0 }));
  const glow = addMesh(new THREE.PlaneGeometry(W * 0.62, H * 0.58), glowMat, room, 0, H * 0.45, -DEPTH + 0.02);
  glow.name = 'thirteenth-window';

  // Brass plate "13" just above the opening, on the Dormer front, in front of everything so the Guests
  // standing on the balcony never hide it.
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_W;
  canvas.height = PLATE_H;
  drawPlate(canvas);
  const plateTex = new THREE.CanvasTexture(canvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(plateTex);
  const plateMat = track(new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, opacity: 0, toneMapped: false, depthTest: false }));
  const plate = addMesh(new THREE.PlaneGeometry(PLATE_SIZE.width, PLATE_SIZE.height), plateMat, root, 0, H + PLATE_SIZE.height / 2 + 0.04, 0.16);
  plate.name = 'thirteenth-plate';
  plate.visible = false;
  plate.renderOrder = 10;

  // Two wooden shutters hinged at the sides of the opening. Each leaf hangs from a hinge group.
  const woodMat = track(toonMaterial(PALETTE.woodDark));
  const brassMat = track(toonMaterial(PALETTE.brass, { emissive: 0x2a1e0e }));
  const hinges: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.name = 'thirteenth-shutter';
    hinge.position.set((s * W) / 2, 0, 0.02);
    root.add(hinge);
    hinges.push(hinge);
    const leaf = addMesh(new THREE.BoxGeometry(W / 2 - 0.02, H, 0.06), woodMat, hinge, (-s * (W / 2 - 0.02)) / 2, H / 2, 0);
    for (const yy of [0.25, 0.75]) addMesh(new THREE.BoxGeometry(W / 2 - 0.1, 0.05, 0.02), brassMat, leaf, 0, (yy - 0.5) * H, 0.04);
  }

  const light = new THREE.PointLight(0xffd27a, 0, 9, 2);
  light.position.set(0, H * 0.6, 1.2);
  light.castShadow = false;
  root.add(light);

  let amount = 0;
  let angle = 0;
  const apply = (a: number): void => {
    amount = a;
    room.visible = a > 0.001;
    plate.visible = room.visible;
    // The room swells to THIRTEENTH_SCALE as it opens, growing up from its sill.
    room.scale.setScalar(1 + (THIRTEENTH_SCALE - 1) * easeOutCubic(a));
    angle = SHUTTER_OPEN_ANGLE * easeOutCubic(a);
    hinges[0]!.rotation.y = -angle;
    hinges[1]!.rotation.y = angle;
    wallMat.opacity = Math.min(1, a * 1.5);
    glowMat.opacity = a;
    plateMat.opacity = a;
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
      // On the Dormer's little balcony, just in front of the open shutters.
      const spacing = Math.min(0.95, (W * 0.9) / Math.max(1, n - 1));
      return new THREE.Vector3(base.x + (i - (n - 1) / 2) * spacing, base.y + 0.05, base.z + 0.7);
    },
    get amount(): number {
      return amount;
    },
    get visible(): boolean {
      return room.visible;
    },
    get shutterAngle(): number {
      return angle;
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
      return { width: W, height: H };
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
