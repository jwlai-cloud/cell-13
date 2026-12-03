// Axis_Labels part (Charm Requirement 7.5). Column letters along the bottom of the Dollhouse and floor
// numbers up the left side, so the Player can read "B2" as column B, floor 2. Each label is a small
// round badge drawn through a CanvasTexture in the self-hosted font (never TextGeometry).
import * as THREE from 'three';
import { PALETTE, cssHex } from '../palette';
import { SLOT_PITCH_X, SLOT_PITCH_Y, slotToCell } from '../slots';

export type AxesPart = {
  /** Label texts in drawing order: column letters, then floor numbers. Exposed for tests. */
  readonly labels: readonly string[];
  dispose(): void;
};

const FONT = "'JetBrains Mono', monospace";
const SIZE = 96;
/** Badge side in world units: about 34 px at 1280 by 720, so the letter or number is at least 16 px. */
export const BADGE = 0.62;

function drawBadge(canvas: HTMLCanvasElement, text: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = cssHex(PALETTE.trimGold);
  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = cssHex(PALETTE.outline);
  ctx.stroke();
  ctx.fillStyle = cssHex(PALETTE.outline);
  ctx.font = `700 ${Math.floor(SIZE * 0.56)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, SIZE / 2, SIZE / 2 + 3);
}

export type AxesOptions = {
  /** z of a column letter at world-frame x (on the front of the stone plinth). Default 1.6. */
  letterZ?: (x: number) => number;
  /** Height of the column letters' centre. Default -0.62 (under the ground slab). */
  letterY?: number;
  /** z of the floor numbers (in front of the bay fronts on the left). Default 1.56. */
  numberZ?: number;
};

export function createAxesPart(
  scene: THREE.Object3D,
  grid: { columns: number; rows: number },
  /** Height of one floor's room cut-out centre above the floor line, used to centre the floor badges. */
  floorCentreY: number,
  options: AxesOptions = {},
): AxesPart {
  const group = new THREE.Group();
  group.name = 'axes';
  const geometry = new THREE.PlaneGeometry(BADGE, BADGE);
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const redraws: Array<() => void> = [];
  const labels: string[] = [];

  const addBadge = (text: string, x: number, y: number, z: number): void => {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    textures.push(texture);
    materials.push(material);
    labels.push(text);
    const redraw = (): void => {
      drawBadge(canvas, text);
      texture.needsUpdate = true;
    };
    redraw();
    redraws.push(redraw);
  };

  // Column letters on the front of the plinth under the ground floor, centred on each column.
  for (let c = 0; c < grid.columns; c++) {
    const x = c * SLOT_PITCH_X;
    addBadge(slotToCell({ col: c, floor: 0 }).replace(/[0-9]+$/, ''), x, options.letterY ?? -0.62, options.letterZ ? options.letterZ(x) : 1.6);
  }
  // Floor numbers on the left edge of the grid, level with each floor.
  for (let f = 0; f < grid.rows; f++) {
    addBadge(String(f + 1), -SLOT_PITCH_X / 2, f * SLOT_PITCH_Y + floorCentreY, options.numberZ ?? 1.56);
  }

  let disposed = false;
  if (typeof document !== 'undefined' && document.fonts) {
    void document.fonts
      .load(`700 48px ${FONT}`)
      .then(() => {
        if (!disposed) for (const redraw of redraws) redraw();
      })
      .catch(() => undefined);
  }

  scene.add(group);
  return {
    labels,
    dispose(): void {
      disposed = true;
      scene.remove(group);
      geometry.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
