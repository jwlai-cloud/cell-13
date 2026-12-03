// Camera framing (Mansion design, Component I). Pure apart from Three.js maths: no DOM, no WebGL context.
// The Hotel looks at the Mansion from a slight three-quarter view below the room grid, so the house towers
// over the Player, and drifts a few degrees on a slow Lissajous. The fit is computed once for the worst of
// the four extreme Drift angles, so the frame never needs to change while drifting.
import * as THREE from 'three';
import { CAMERA_FOV_DEG } from './palette';
import { PLINTH_HEIGHT } from './parts/shell/layout';

/** Camera direction from the target: azimuth to the right of front-on, elevation above (below 0 looks up). */
export type CameraAngles = { azimuthDeg: number; elevationDeg: number };

export const BASE_ANGLES: CameraAngles = { azimuthDeg: 10, elevationDeg: -5 };
export const DRIFT = { azimuthDeg: 2, elevationDeg: 1, periodSeconds: 24 } as const;

/** Share of the panel height the frame box fills, and the widest share it may take. */
export const FILL_HEIGHT = 0.96;
export const FILL_WIDTH_MAX = 0.97;

/** The whole building leans a little so it looks crooked (radians, about 1.7 degrees; the tiers lean too). */
export const BUILDING_TILT = 0.03;

/**
 * The lean used for a Grid `floors` high: the full BUILDING_TILT up to three floors, less for a taller
 * Grid (the Sandbox), where the tilted outline would otherwise shrink every room on screen.
 */
export function buildingTilt(floors = 3): number {
  return BUILDING_TILT * Math.min(1, 3 / Math.max(1, floors));
}

const toRad = (deg: number): number => (deg * Math.PI) / 180;

function asAngles(a: CameraAngles | number | undefined): CameraAngles {
  if (a === undefined) return BASE_ANGLES;
  // The Spec 2 overload: a plain number is an elevation in degrees, front-on.
  if (typeof a === 'number') return { azimuthDeg: 0, elevationDeg: a };
  return a;
}

/** Camera position `distance` from `target` in the direction given by `angles` (or a Spec 2 elevation). */
export function cameraPositionFor(
  target: THREE.Vector3,
  angles: CameraAngles | number = BASE_ANGLES,
  distance = 40,
): THREE.Vector3 {
  const { azimuthDeg, elevationDeg } = asAngles(angles);
  const az = toRad(azimuthDeg);
  const el = toRad(elevationDeg);
  return new THREE.Vector3(
    target.x + Math.sin(az) * Math.cos(el) * distance,
    target.y + Math.sin(el) * distance,
    target.z + Math.cos(az) * Math.cos(el) * distance,
  );
}

/** Drift angles at `timeSec`: a smooth ellipse round `base`, one lap per DRIFT.periodSeconds. */
export function driftAngles(timeSec: number, base: CameraAngles = BASE_ANGLES): CameraAngles {
  const w = (2 * Math.PI * (Number.isFinite(timeSec) ? timeSec : 0)) / DRIFT.periodSeconds;
  return {
    azimuthDeg: base.azimuthDeg + DRIFT.azimuthDeg * Math.sin(w),
    elevationDeg: base.elevationDeg + DRIFT.elevationDeg * Math.cos(w),
  };
}

/** The four extreme Drift angles (every combination of the two amplitudes). */
export function extremeAngles(base: CameraAngles = BASE_ANGLES): CameraAngles[] {
  const out: CameraAngles[] = [];
  for (const a of [-1, 1]) for (const e of [-1, 1]) {
    out.push({ azimuthDeg: base.azimuthDeg + a * DRIFT.azimuthDeg, elevationDeg: base.elevationDeg + e * DRIFT.elevationDeg });
  }
  return out;
}

function boxCorners(box: THREE.Box3): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) out.push(new THREE.Vector3(x, y, z));
  return out;
}

/** A camera placed at `distance` from the centre of `box`, looking at it, with its matrices updated. */
export function placedCamera(box: THREE.Box3, aspect: number, angles: CameraAngles | number, distance: number): THREE.PerspectiveCamera {
  const target = box.getCenter(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, aspect, 0.1, 400);
  cam.position.copy(cameraPositionFor(target, angles, distance));
  cam.lookAt(target);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
}

/**
 * Camera distance that frames `box` so it fills FILL_HEIGHT of the view height (or less if that would
 * exceed FILL_WIDTH_MAX of the width), seen from `angles`. Without angles it uses the worst of the four
 * extreme Drift angles round BASE_ANGLES, so the box fits at every Drift angle.
 */
export function fitCameraDistance(box: THREE.Box3, aspect: number, angles?: CameraAngles | number): number {
  if (angles === undefined) return Math.max(...extremeAngles().map((a) => fitCameraDistance(box, aspect, a)));
  const corners = boxCorners(box);
  const extents = (d: number): { w: number; h: number } => {
    const cam = placedCamera(box, aspect, angles, d);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of corners) {
      const p = c.clone().project(cam);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    // Half extents in NDC, measured from the centre so an off-centre box still fits on both sides.
    return { w: Math.max(maxX, -minX), h: Math.max(maxY, -minY) };
  };
  // Extents shrink as the camera moves away, so bisect for the nearest distance that fits both limits.
  let lo = 4;
  let hi = 160;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const e = extents(mid);
    if (e.h > FILL_HEIGHT || e.w > FILL_WIDTH_MAX) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * Projected width in pixels of a front face `slotWorldWidth` wide at the centre of `box`, at the fitted
 * distance and `angles`. `panelPx` is the panel width in pixels and `aspect` its width over height.
 */
export function slotPixelWidth(
  box: THREE.Box3,
  aspect: number,
  panelPx: number,
  slotWorldWidth: number,
  angles: CameraAngles | number = BASE_ANGLES,
  frontZ = 1.3,
): number {
  const d = fitCameraDistance(box, aspect);
  const cam = placedCamera(box, aspect, angles, d);
  const front = box.getCenter(new THREE.Vector3()).setZ(frontZ);
  const left = front.clone().add(new THREE.Vector3(-slotWorldWidth / 2, 0, 0)).project(cam);
  const right = front.clone().add(new THREE.Vector3(slotWorldWidth / 2, 0, 0)).project(cam);
  return ((right.x - left.x) / 2) * panelPx;
}

/**
 * Matrix from the building frame to the world: the building stands on its plinth (raised by
 * PLINTH_HEIGHT) and leans buildingTilt(floors) about a pivot at `centreX`. The Hotel builds its pivot and
 * building groups from the same values.
 */
export function buildingMatrix(centreX: number, floors = 3): THREE.Matrix4 {
  const toPivot = new THREE.Matrix4().makeTranslation(centreX, 0, 0);
  const tilt = new THREE.Matrix4().makeRotationZ(buildingTilt(floors));
  const offset = new THREE.Matrix4().makeTranslation(-centreX, PLINTH_HEIGHT, 0);
  return toPivot.multiply(tilt).multiply(offset);
}
