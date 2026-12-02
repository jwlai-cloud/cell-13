// Slot hover (Charm design, Component G). A pointer-move raycaster over the Slot hit planes. It reports a
// Cell address taken from static Level geometry (`userData.cell`), never Cell text. Pointer moves are
// stored and answered once per animation frame (`flush`), and the callback fires only when the Slot
// under the pointer changes.
import * as THREE from 'three';

/** The Cell address of the first hit that carries one, or null. Unknown objects are ignored. */
export function slotAddressFromHits(hits: ReadonlyArray<{ object: THREE.Object3D }>): string | null {
  for (const h of hits) {
    const cell = h.object.userData['cell'];
    if (typeof cell === 'string' && /^[A-Z][0-9]+$/.test(cell)) return cell;
  }
  return null;
}

/** Cell address of the Slot under normalised device coordinates `ndc`, or null when nothing is hit. */
export function pickSlot(
  ndc: { x: number; y: number },
  camera: THREE.Camera,
  targets: readonly THREE.Object3D[],
): string | null {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  return slotAddressFromHits(raycaster.intersectObjects(targets as THREE.Object3D[], false));
}

export type SlotHover = {
  /** Answer the latest pointer position. Call once per animation frame. */
  flush(): void;
  dispose(): void;
};

export function createSlotHover(
  element: HTMLElement,
  getCamera: () => THREE.Camera,
  getTargets: () => readonly THREE.Object3D[],
  callback: (address: string | null) => void,
): SlotHover {
  let pending: { x: number; y: number } | null | undefined; // undefined: nothing new
  let current: string | null = null;
  const onMove = (event: PointerEvent): void => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pending = {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    };
  };
  const onLeave = (): void => {
    pending = null;
  };
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerleave', onLeave);
  return {
    flush(): void {
      if (pending === undefined) return;
      const at = pending;
      pending = undefined;
      const next = at === null ? null : pickSlot(at, getCamera(), getTargets());
      if (next === current) return;
      current = next;
      callback(next);
    },
    dispose(): void {
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
    },
  };
}
