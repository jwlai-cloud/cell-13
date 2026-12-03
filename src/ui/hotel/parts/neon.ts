// Neon_Outline (Mansion design K, Requirement 9). A glowing cyan line along a Room's Arch_Opening: up one
// side, over the arch and down the other. `valued` while the Cell holds a value above 0; `selected` is
// thicker and brighter with a slow soft pulse, so the selection is never shown by colour alone. Light
// source material (`toneMapped: false`, colour above 1) so only it blooms. Owned by each Room part; the
// part knows nothing about Cells.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { archPoints } from './shell/arch';

export type NeonMode = 'off' | 'valued' | 'selected' | 'preview';

export const NEON_VALUED = { radius: 0.035, brightness: 1.6 } as const;
/** The faint outline of the Draft preview (Mansion 15.7): the valued line at a lower brightness. */
export const NEON_PREVIEW = { radius: 0.035, brightness: 0.7 } as const;
export const NEON_SELECTED = { radius: 0.06, brightness: 2.4, pulseHz: 0.8 } as const;
/** How far the selected brightness dips in its pulse (a soft swell, never a flash). */
export const NEON_PULSE_DEPTH = 0.2;

export type ArchSize = { width: number; bottom: number; top: number; rise: number };

export type NeonOutline = {
  setMode(m: NeonMode): void;
  readonly mode: NeonMode;
  /** Rebuild the line for an arch hole of this size (a Room that widens). */
  setArch(arch: ArchSize): void;
  /** Current width of the arch the line follows. */
  readonly width: number;
  /** Current brightness of the visible line (0 when off). */
  readonly brightness: number;
  /** Current tube radius of the visible line (0 when off). */
  readonly radius: number;
  setReducedMotion(on: boolean): void;
  tick(timeSec: number): void;
  dispose(): void;
};

/** Brightness of the selected outline at a time. Steady under reduced motion. Pure. */
export function selectedBrightness(timeSec: number, reducedMotion: boolean): number {
  if (reducedMotion) return NEON_SELECTED.brightness;
  const s = 0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * NEON_SELECTED.pulseHz);
  return NEON_SELECTED.brightness * (1 - NEON_PULSE_DEPTH * (1 - s));
}

/** The open path along an arch: from the bottom of the left side, over the top, to the bottom of the right. */
export function neonPath(arch: ArchSize): THREE.CurvePath<THREE.Vector3> {
  // archPoints runs bottom-left, bottom-right, up the right side, over the arch, then down to the left spring.
  const pts = archPoints(arch.width, arch.bottom, arch.top, arch.rise);
  const ordered = [pts[1]!, ...pts.slice(2), pts[0]!];
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i]!;
    const b = ordered[i + 1]!;
    path.add(new THREE.LineCurve3(new THREE.Vector3(a.x, a.y, 0), new THREE.Vector3(b.x, b.y, 0)));
  }
  return path;
}

export function createNeonOutline(parent: THREE.Object3D, arch: ArchSize): NeonOutline {
  const group = new THREE.Group();
  group.name = 'neon-outline';
  parent.add(group);
  const makeMat = (): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.neonCyan), toneMapped: false });
  const valuedMat = makeMat();
  const selectedMat = makeMat();
  valuedMat.color.multiplyScalar(NEON_VALUED.brightness);
  let valued: THREE.Mesh | null = null;
  let selected: THREE.Mesh | null = null;
  let mode: NeonMode = 'off';
  let reduced = false;
  let current = arch;
  let bright = 0;

  const build = (a: ArchSize): void => {
    current = a;
    for (const m of [valued, selected]) {
      if (!m) continue;
      group.remove(m);
      m.geometry.dispose();
    }
    const path = neonPath(a);
    valued = new THREE.Mesh(new THREE.TubeGeometry(path, 48, NEON_VALUED.radius, 6, false), valuedMat);
    valued.name = 'neon-valued';
    selected = new THREE.Mesh(new THREE.TubeGeometry(path, 48, NEON_SELECTED.radius, 6, false), selectedMat);
    selected.name = 'neon-selected';
    group.add(valued, selected);
    show();
  };
  const setSelectedBrightness = (b: number): void => {
    selectedMat.color.set(PALETTE.neonCyan).multiplyScalar(b);
    if (mode === 'selected') bright = b;
  };
  const show = (): void => {
    if (valued) valued.visible = mode === 'valued' || mode === 'preview';
    valuedMat.color.set(PALETTE.neonCyan).multiplyScalar(mode === 'preview' ? NEON_PREVIEW.brightness : NEON_VALUED.brightness);
    if (selected) selected.visible = mode === 'selected';
    if (mode === 'off') bright = 0;
    else if (mode === 'valued') bright = NEON_VALUED.brightness;
    else if (mode === 'preview') bright = NEON_PREVIEW.brightness;
    else setSelectedBrightness(NEON_SELECTED.brightness);
  };
  build(arch);

  return {
    setMode(m: NeonMode): void {
      if (m === mode) return;
      mode = m;
      show();
    },
    get mode(): NeonMode {
      return mode;
    },
    setArch(a: ArchSize): void {
      if (Math.abs(a.width - current.width) < 0.02 && a.top === current.top && a.bottom === current.bottom) return;
      build(a);
    },
    get width(): number {
      return current.width;
    },
    get brightness(): number {
      return bright;
    },
    get radius(): number {
      return mode === 'off' ? 0 : mode === 'selected' ? NEON_SELECTED.radius : NEON_VALUED.radius;
    },
    setReducedMotion(on: boolean): void {
      reduced = on;
      if (on && mode === 'selected') setSelectedBrightness(NEON_SELECTED.brightness);
    },
    tick(timeSec: number): void {
      if (mode !== 'selected') return;
      setSelectedBrightness(selectedBrightness(timeSec, reduced));
    },
    dispose(): void {
      parent.remove(group);
      valued?.geometry.dispose();
      selected?.geometry.dispose();
      valuedMat.dispose();
      selectedMat.dispose();
    },
  };
}
