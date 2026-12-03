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

/** A press and release closer than this many pixels is a click, even across a Slot edge. */
export const DRAG_CLICK_PX = 6;

export type SlotPointerCallbacks = {
  hover?: (address: string | null) => void;
  click?: (address: string) => void;
  drag?: (from: string, to: string) => void;
};

/**
 * The pointer helper (Mansion design M): hover as before, plus click and drag. `pointerdown` records the
 * press Slot; `pointerup` on the same Slot (or after a move under DRAG_CLICK_PX) is a click, on another
 * Slot a drag. The canvas calls `preventDefault()` on `mousedown`, so focus stays in the Formula_Bar.
 * Press and release are raycast at once with the live camera.
 */
export function createSlotPointer(
  element: HTMLElement,
  getCamera: () => THREE.Camera,
  getTargets: () => readonly THREE.Object3D[],
  callbacks: SlotPointerCallbacks,
): SlotHover {
  let pending: { x: number; y: number } | null | undefined; // undefined: nothing new
  let current: string | null = null;
  let press: { cell: string; x: number; y: number } | null = null;
  const ndcOf = (event: { clientX: number; clientY: number }): { x: number; y: number } | null => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    };
  };
  const onMove = (event: PointerEvent): void => {
    const at = ndcOf(event);
    if (at) pending = at;
  };
  const onLeave = (): void => {
    pending = null;
  };
  const onDown = (event: PointerEvent): void => {
    const at = ndcOf(event);
    const cell = at ? pickSlot(at, getCamera(), getTargets()) : null;
    press = cell ? { cell, x: event.clientX, y: event.clientY } : null;
  };
  const onUp = (event: PointerEvent): void => {
    const from = press;
    press = null;
    if (!from) return;
    const moved = Math.hypot(event.clientX - from.x, event.clientY - from.y);
    const at = ndcOf(event);
    const to = at ? pickSlot(at, getCamera(), getTargets()) : null;
    if (moved < DRAG_CLICK_PX || to === null || to === from.cell) callbacks.click?.(from.cell);
    else callbacks.drag?.(from.cell, to);
  };
  const onMouseDown = (event: MouseEvent): void => event.preventDefault();
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerleave', onLeave);
  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('mousedown', onMouseDown);
  return {
    flush(): void {
      if (pending === undefined) return;
      const at = pending;
      pending = undefined;
      const next = at === null ? null : pickSlot(at, getCamera(), getTargets());
      if (next === current) return;
      current = next;
      callbacks.hover?.(next);
    },
    dispose(): void {
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('mousedown', onMouseDown);
    },
  };
}

/** Hover only (Charm): the pointer helper with just the hover callback. */
export function createSlotHover(
  element: HTMLElement,
  getCamera: () => THREE.Camera,
  getTargets: () => readonly THREE.Object3D[],
  callback: (address: string | null) => void,
): SlotHover {
  return createSlotPointer(element, getCamera, getTargets, { hover: callback });
}
