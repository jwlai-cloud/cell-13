// Shadow part (Haunting design, Component F). The Night Auditor's Shadow_Figure: a tall hat, a long
// body and two white eyes, built from primitives. It stands behind the roof, taller than the Hotel,
// and rises over FIGURE_SECONDS when the haunting starts and sinks when it ends. `tipHat()` lifts the
// hat once (the ending). It is the only large dark shape in the picture and is hidden in the calm state.
// Under reduced motion it jumps to its end state and the hat does not move.
// The part reads no Cell text and no SceneState.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { FIGURE_SECONDS, figureRise } from '../haunt';
import { CALL_HAT_ANGLE, MOMENT_SECONDS, curtainCallPose } from '../moments';

export type ShadowPart = {
  /** Start rising (reaches 1 after FIGURE_SECONDS; at once under reduced motion). */
  rise(): void;
  /** Start sinking (reaches 0 after FIGURE_SECONDS; at once under reduced motion). */
  sink(): void;
  /** Lift the hat once over TIP_SECONDS. Does nothing under reduced motion or while hidden. */
  tipHat(): void;
  /**
   * Level 7's solve moment (handover 18): peek up, tip the hat and sink again, all within MOMENT_SECONDS.
   * Does nothing under reduced motion or while the figure is already up (the haunting).
   */
  curtainCall(): void;
  /** True while the curtain call runs. */
  readonly calling: boolean;
  /** Advance the animation. `dt` in seconds. */
  tick(dt: number): void;
  setReducedMotion(on: boolean): void;
  /** Rise amount 0..1 (1 is fully up). */
  readonly amount: number;
  /** True while any part of the figure is on show. */
  readonly visible: boolean;
  /** Hat tilt in radians (0 at rest). */
  readonly hatAngle: number;
  /** Seconds of one hat tip. */
  readonly tipSeconds: number;
  /** Width and height of the figure including the hat, in world units. */
  readonly size: { width: number; height: number };
  /** The figure's group. */
  readonly object: THREE.Group;
  dispose(): void;
};

export type ShadowOptions = {
  /** Centre of the figure's feet in the Hotel frame (behind the roof). */
  base: THREE.Vector3;
  /** Total height including the hat. */
  height: number;
};

export const TIP_SECONDS = 1;
/** Widest part (the hat brim) as a share of the height. */
export const WIDTH_SHARE = 0.34;
/** Largest share of the panel the figure may cover. */
export const MAX_PANEL_SHARE = 0.4;

export function createShadowPart(parent: THREE.Object3D, options: ShadowOptions): ShadowPart {
  const { base, height } = options;
  const root = new THREE.Group();
  root.name = 'shadow-figure';
  root.visible = false;
  parent.add(root);

  const body = new THREE.Group();
  root.add(body);

  const geos: THREE.BufferGeometry[] = [];
  const dark = new THREE.MeshBasicMaterial({ color: PALETTE.shadowFigure, transparent: true, opacity: 0.94 });
  const white = new THREE.MeshBasicMaterial({ color: PALETTE.shadowEyes, toneMapped: false });
  const make = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => {
    geos.push(g);
    return new THREE.Mesh(g, m);
  };

  // Proportions are shares of `height`: robe 0.66, head and neck 0.13, crown 0.2 (the brim adds 0.01).
  const bodyH = height * 0.66;
  const headR = height * 0.085;
  const brimR = height * (WIDTH_SHARE / 2);
  const crownH = height * 0.2;
  const crownR = height * 0.095;

  // A long, tapering robe (wide at the foot, narrow at the neck).
  const robe = make(new THREE.CylinderGeometry(height * 0.07, height * 0.16, bodyH, 20), dark);
  robe.position.y = bodyH / 2;
  body.add(robe);
  const headY = bodyH + headR * 0.8;
  const head = make(new THREE.SphereGeometry(headR, 18, 14), dark);
  head.position.y = headY;
  body.add(head);
  // Two white eyes on the face (toward the camera).
  for (const sx of [-1, 1]) {
    const eye = make(new THREE.SphereGeometry(headR * 0.22, 10, 8), white);
    eye.position.set(sx * headR * 0.38, headY + headR * 0.1, headR * 0.82);
    body.add(eye);
  }

  // The hat: a flat brim and a tall crown, pivoting at the brim's edge so it can lift.
  const hat = new THREE.Group();
  hat.position.set(0, headY + headR * 0.7, 0);
  const brim = make(new THREE.CylinderGeometry(brimR, brimR, height * 0.018, 24), dark);
  hat.add(brim);
  const crown = make(new THREE.CylinderGeometry(crownR * 0.9, crownR, crownH, 20), dark);
  crown.position.y = crownH / 2;
  hat.add(crown);
  body.add(hat);

  root.position.copy(base);

  let target = 0;
  let amount = 0;
  let from = 0;
  let elapsed = FIGURE_SECONDS;
  let reduced = false;
  let tipping = -1;
  let hatAngle = 0;
  /** Seconds into the curtain call, or -1 when none runs. */
  let call = -1;

  const place = (): void => {
    // Slide up from behind the Hotel: the lower the amount, the further down the figure sits.
    body.position.y = -(1 - amount) * height * 0.95;
    root.visible = amount > 0.001;
  };
  const setTarget = (t: number): void => {
    if (t === target && (reduced || elapsed >= FIGURE_SECONDS)) return;
    target = t;
    if (reduced) {
      amount = t;
      elapsed = FIGURE_SECONDS;
      place();
      return;
    }
    from = amount;
    elapsed = 0;
  };
  place();

  return {
    rise(): void {
      call = -1;
      setTarget(1);
    },
    sink(): void {
      setTarget(0);
      tipping = -1;
      hatAngle = 0;
      hat.rotation.z = 0;
    },
    tipHat(): void {
      if (reduced || amount <= 0.001) return;
      tipping = 0;
    },
    curtainCall(): void {
      if (reduced || target > 0 || amount > 0.001) return;
      call = 0;
    },
    get calling(): boolean {
      return call >= 0;
    },
    tick(dt: number): void {
      if (call >= 0) {
        call += Math.max(0, dt);
        const pose = curtainCallPose(call);
        amount = pose.amount;
        hatAngle = -CALL_HAT_ANGLE * pose.hat;
        hat.rotation.z = hatAngle;
        hat.position.y = headY + headR * 0.7 + headR * 0.5 * pose.hat;
        if (call >= MOMENT_SECONDS) {
          call = -1;
          amount = 0;
          hatAngle = 0;
          hat.rotation.z = 0;
          hat.position.y = headY + headR * 0.7;
        }
        place();
        return;
      }
      if (elapsed < FIGURE_SECONDS) {
        elapsed = Math.min(FIGURE_SECONDS, elapsed + Math.max(0, dt));
        const k = figureRise(elapsed, 1);
        amount = from + (target - from) * k;
        place();
      }
      if (tipping >= 0) {
        tipping += Math.max(0, dt);
        if (tipping >= TIP_SECONDS) {
          tipping = -1;
          hatAngle = 0;
        } else {
          const s = Math.sin((tipping / TIP_SECONDS) * Math.PI);
          hatAngle = -0.5 * s;
        }
        hat.rotation.z = hatAngle;
        hat.position.y = headY + headR * 0.7 + (tipping >= 0 ? headR * 0.5 * Math.sin((tipping / TIP_SECONDS) * Math.PI) : 0);
      }
    },
    setReducedMotion(on: boolean): void {
      reduced = on;
      if (on) {
        call = -1;
        amount = target;
        elapsed = FIGURE_SECONDS;
        tipping = -1;
        hatAngle = 0;
        hat.rotation.z = 0;
        place();
      }
    },
    get amount(): number {
      return amount;
    },
    get visible(): boolean {
      return root.visible;
    },
    get hatAngle(): number {
      return hatAngle;
    },
    get tipSeconds(): number {
      return TIP_SECONDS;
    },
    get size(): { width: number; height: number } {
      return { width: height * WIDTH_SHARE, height };
    },
    get object(): THREE.Group {
      return root;
    },
    dispose(): void {
      parent.remove(root);
      for (const g of geos) g.dispose();
      dark.dispose();
      white.dispose();
    },
  };
}
