// Loop_Ring part (Mansion design K, Requirement 11). While haunted, a closed ring of hot-pink arrows joins
// the Loop_Rooms: an ellipse round their centres (a small circle for one Room) that runs in cycle order,
// with 12 arrow heads chasing round it, one lap every 3 s. It sits just behind the door plates, so no
// plate is ever covered, and the Guests ride it in front. On hide it fades out over 0.5 s. Under reduced
// motion the arrows stand still and it shows and hides at once. Knows nothing about Cells.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { ROOM_FRONT_Z } from './shell/layout';

/** The Loop_Ring plane: in front of the arch brass, just behind the door plates (Mansion 11.8). */
export const LOOP_RING_Z = ROOM_FRONT_Z + 0.125;

export const RING_ARROWS = 12;
export const RING_LAP_SECONDS = 3;
export const RING_FADE_SECONDS = 0.5;
/** Radius of the small ring round a single Loop_Room. */
export const RING_SINGLE_RADIUS = 0.6;
/** How far the ring stands out round the outermost Loop_Rooms, sideways and up and down. */
export const RING_PAD_X = 0.9;
export const RING_PAD_Y = 0.5;
export const RING_TUBE_RADIUS = 0.03;
const RING_SEGMENTS = 48;

export type LoopRingPart = {
  /** Show the ring through these Room centres (in cycle order). */
  show(points: readonly THREE.Vector3[]): void;
  /** Fade the ring out (at once under reduced motion). */
  hide(): void;
  tick(dt: number): void;
  setReducedMotion(on: boolean): void;
  /** The ring curve (closed), or null before the first `show`. Guests ride it. */
  readonly curve: THREE.CatmullRomCurve3 | null;
  /** Opacity right now, 0 to 1. */
  readonly opacity: number;
  /** True while the ring is drawn (also while fading out). */
  readonly visible: boolean;
  /** Arrow positions along the ring right now, 0 to 1. */
  arrowPositions(): number[];
  dispose(): void;
};

/**
 * The closed ring through a point in front of each Loop_Room, at `frontZ`. Pure. One point gives a small
 * circle; more give an ellipse round their centres whose direction follows the cycle order.
 */
export function loopRingCurve(points: readonly THREE.Vector3[], frontZ: number): THREE.CatmullRomCurve3 {
  const n = Math.max(1, points.length);
  const cx = points.length ? points.reduce((s, p) => s + p.x, 0) / n : 0;
  const cy = points.length ? points.reduce((s, p) => s + p.y, 0) / n : 0;
  let rx = RING_SINGLE_RADIUS;
  let ry = RING_SINGLE_RADIUS;
  let dir = 1; // +1 counter-clockwise, -1 clockwise (as seen from the front)
  let startAngle = Math.PI / 2;
  if (points.length >= 2) {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    rx = (Math.max(...xs) - Math.min(...xs)) / 2 + RING_PAD_X;
    ry = (Math.max(...ys) - Math.min(...ys)) / 2 + RING_PAD_Y;
    // Turning direction from the cycle order: the signed area, or for Rooms in a line the first step.
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      area += (a.x - cx) * (b.y - cy) - (b.x - cx) * (a.y - cy);
    }
    const a0 = points[0]!;
    const a1 = points[1]!;
    if (Math.abs(area) > 1e-6) dir = area > 0 ? 1 : -1;
    else if (Math.abs(a1.x - a0.x) > 1e-6) dir = a1.x > a0.x ? -1 : 1; // run along the top toward the next Room
    else dir = a1.y > a0.y ? 1 : -1;
    startAngle = Math.atan2((a0.y - cy) / ry || 1, (a0.x - cx) / rx);
  }
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const t = startAngle + (dir * i * Math.PI * 2) / RING_SEGMENTS;
    pts.push(new THREE.Vector3(cx + rx * Math.cos(t), cy + ry * Math.sin(t), frontZ));
  }
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

/** Position (0 to 1) of arrow `i` at `elapsed` seconds: one lap every RING_LAP_SECONDS. Pure. */
export function arrowU(elapsed: number, i: number): number {
  const lap = (((elapsed / RING_LAP_SECONDS) % 1) + 1) % 1;
  return (lap + i / RING_ARROWS) % 1;
}

export function createLoopRingPart(parent: THREE.Object3D, frontZ = 0): LoopRingPart {
  const group = new THREE.Group();
  group.name = 'loop-ring';
  group.visible = false;
  parent.add(group);
  const color = new THREE.Color(PALETTE.loopPink).multiplyScalar(1.6);
  const tubeMat = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 1 });
  const arrowMat = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 1 });
  // An arrow head: a flat cone pointing along +y, turned to the ring tangent each frame.
  const arrowGeo = new THREE.ConeGeometry(0.11, 0.26, 3);
  arrowGeo.scale(1, 1, 0.35);
  let tube: THREE.Mesh | null = null;
  const arrows: THREE.Mesh[] = [];
  for (let i = 0; i < RING_ARROWS; i++) {
    const m = new THREE.Mesh(arrowGeo, arrowMat);
    m.name = 'loop-arrow';
    group.add(m);
    arrows.push(m);
  }
  let curve: THREE.CatmullRomCurve3 | null = null;
  let reduced = false;
  let elapsed = 0;
  let opacity = 0;
  let fading = false;
  const up = new THREE.Vector3(0, 1, 0);

  const setOpacity = (o: number): void => {
    opacity = o;
    tubeMat.opacity = o;
    arrowMat.opacity = o;
    group.visible = o > 0;
  };
  const placeArrows = (): void => {
    if (!curve) return;
    const t = reduced ? 0 : elapsed;
    arrows.forEach((m, i) => {
      const u = arrowU(t, i);
      m.position.copy(curve!.getPointAt(u));
      const tangent = curve!.getTangentAt(u);
      m.quaternion.setFromUnitVectors(up, tangent.normalize());
    });
  };

  return {
    show(points: readonly THREE.Vector3[]): void {
      curve = loopRingCurve(points, frontZ);
      if (tube) {
        group.remove(tube);
        tube.geometry.dispose();
      }
      tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, RING_TUBE_RADIUS, 6, true), tubeMat);
      tube.name = 'loop-ring-tube';
      group.add(tube);
      fading = false;
      setOpacity(1);
      placeArrows();
    },
    hide(): void {
      if (!group.visible) return;
      if (reduced) {
        fading = false;
        setOpacity(0);
        return;
      }
      fading = true;
    },
    tick(dt: number): void {
      if (!group.visible) return;
      const step = Math.min(Math.max(0, dt), 0.1);
      if (!reduced) elapsed += step;
      if (fading) {
        const next = opacity - step / RING_FADE_SECONDS;
        if (next <= 0) {
          fading = false;
          setOpacity(0);
          return;
        }
        setOpacity(next);
      }
      placeArrows();
    },
    setReducedMotion(on: boolean): void {
      reduced = on;
      if (on && fading) {
        fading = false;
        setOpacity(0);
      }
      placeArrows();
    },
    get curve(): THREE.CatmullRomCurve3 | null {
      return curve;
    },
    get opacity(): number {
      return opacity;
    },
    get visible(): boolean {
      return group.visible;
    },
    arrowPositions(): number[] {
      const t = reduced ? 0 : elapsed;
      return arrows.map((_, i) => arrowU(t, i));
    },
    dispose(): void {
      parent.remove(group);
      tube?.geometry.dispose();
      arrowGeo.dispose();
      tubeMat.dispose();
      arrowMat.dispose();
    },
  };
}
