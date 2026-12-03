// Mansion root (Mansion design, Component G; was the Spec 2 facade). The body of the Hotel around the
// Rooms, built in code from `shell/layout.ts`: a stone plinth with front steps, one rounded Bay_Tier per
// floor with a brass Balcony_Rail, a fish-scale slate Mansard with five Dormers, three Turrets, the round
// Side_Tower, the curved Staircase and two crooked Chimneys. It also closes every grid slot that has no
// Room with a dark window, and keeps a small lit lantern on the Side_Tower. It is static geometry from the
// Level's grid bounds: it reads no Cell text and no SceneState. The Shell casts no shadows.
import * as THREE from 'three';
import { PALETTE } from '../palette';
import { LANTERN_LIGHT_DISTANCE, LANTERN_LIGHT_INTENSITY } from '../lights';
import { toonMaterial } from '../toon';
import { makeClapboardTexture, makeFishScaleTexture } from '../textures';
import { ROOM_DEPTH, ROOM_HEIGHT, ROOM_SPACING_X, ROOM_SPACING_Y, ROOM_WIDTH } from './room';
import {
  BAY_BACK_Z,
  PITCH_Y,
  RAIL_HEIGHT,
  arcFrontZ,
  mansionLayout,
  signCentre,
  type MansionLayout,
} from './shell/layout';
import { baySlabGeometry, createKit, type ShellMaterials } from './shell/arch';
import { bayFrontAt, createTiersPart, type TiersPart } from './shell/tiers';
import { createMansardPart, type MansardPart } from './shell/mansard';
import { createTowersPart, type TowersPart } from './shell/towers';
import { createStaircasePart, type StaircasePart } from './shell/staircase';
import { createChimneysPart, type ChimneysPart } from './shell/chimneys';

export type FacadeOptions = {
  /** Number of grid columns and floors the building spans (at least every Room slot). */
  columns: number;
  floors: number;
  /** Slots holding a Room, as "col,floor". Every other slot gets a closed dark window. */
  occupied: ReadonlySet<string>;
  /**
   * The Level has a Finale: the central Dormer is left open for the Thirteenth_Room part (which brings
   * its own shutters). Otherwise the Dormer shows closed shutters.
   */
  finale?: boolean;
};

export type LanternSpot = { at: THREE.Vector3; kind: 'hanging' | 'standing' };

export type FacadePart = {
  /** Advance the lantern flicker. `timeSec` is wall-clock seconds. */
  tick(timeSec: number, lightScale?: number): void;
  setReducedMotion(on: boolean): void;
  /** Dim the lantern and the windows toward the haunted look. `k` 0 is calm, 1 is fully haunted. */
  setHaunt(k: number): void;
  /** Box of the whole Mansion (every Shell part, the plinth, the Staircase and the Sign). */
  readonly bounds: THREE.Box3;
  /** What the camera frames: the room grid with its axis labels, the Mansard and the central Dormer. */
  readonly frameBox: THREE.Box3;
  /** Where the roof Sign sits (centre of its board), on the Mansard front under the central Dormer. */
  readonly signPosition: THREE.Vector3;
  /** Centres of the closed windows in empty slots. */
  readonly windowSpots: readonly THREE.Vector3[];
  /** Tops of the two chimneys (the second one leans the other way), where the roof dressing puts its smoke. */
  readonly chimneyTops: readonly THREE.Vector3[];
  /** Left and right ends of the front eave (the roof slab under the Mansard), for the Light_String. */
  readonly eave: { left: THREE.Vector3; right: THREE.Vector3 };
  /** y of the top of the Balcony_Rail of `floor` (0 is the ground floor). */
  railY(floor: number): number;
  /** z of the bay front of `floor` at x. */
  bayFront(floor: number, x: number): number;
  /** z of the front of the stone plinth at x (where the column letters sit). */
  plinthFront(x: number): number;
  /** The central Dormer's opening: bottom centre on its front plane, and its size. */
  readonly dormer: { centre: THREE.Vector3; width: number; height: number };
  /** Places for the Lanterns of task 4: hanging brackets on the walls and standing ones by the steps. */
  readonly lanternSpots: readonly LanternSpot[];
  /** Top centre of every Staircase step, from the ground up. */
  readonly stairSteps: readonly THREE.Vector3[];
  /** The pure layout the Mansion was built from. */
  readonly layout: MansionLayout;
  /** Current lantern light intensity. Exposed for tests. */
  readonly lanternIntensity: number;
  dispose(): void;
};

const PLINTH_GROW = 0.3;
const PLINTH_BULGE = 0.1;
/** Height of the column letters on the plinth face (their badge centre, in the building frame). */
export const LETTER_Y = -0.46;

/** Lantern flicker multiplier near 1. Deterministic. */
export function lanternFlicker(timeSec: number): number {
  return 1 + 0.12 * Math.sin(timeSec * 6.1) + 0.08 * Math.sin(timeSec * 13.7 + 0.8);
}

export function createFacadePart(scene: THREE.Object3D, options: FacadeOptions): FacadePart {
  const cols = Math.max(1, options.columns);
  const floors = Math.max(1, options.floors);
  const layout = mansionLayout(cols, floors);
  const group = new THREE.Group();
  group.name = 'facade';
  const kit = createKit();
  const textures: THREE.Texture[] = [];

  const clap = makeClapboardTexture();
  const scales = makeFishScaleTexture();
  scales.repeat.set(Math.max(3, layout.mansard.width / 2.4), 2.2);
  textures.push(clap, scales);
  const stoneColour = new THREE.Color(PALETTE.slate).lerp(new THREE.Color(PALETTE.moon), 0.28).getHex();
  const mats: ShellMaterials & { roof: THREE.Material } = {
    wall: kit.mat(toonMaterial(PALETTE.wine, { map: clap })),
    stone: kit.mat(toonMaterial(stoneColour)),
    slate: kit.mat(toonMaterial(PALETTE.slate)),
    roof: kit.mat(toonMaterial(0x8a93ab, { map: scales })),
    wood: kit.mat(toonMaterial(PALETTE.woodDark)),
    brass: kit.mat(toonMaterial(PALETTE.brass, { emissive: 0x2a1e0e })),
    glass: kit.mat(toonMaterial(PALETTE.amber, { emissive: PALETTE.amber, emissiveIntensity: 0.9 })),
  };
  const darkGlass = kit.mat(toonMaterial(0x3b3f9a, { emissive: 0x1a2060 }));
  const lanternMat = kit.mat(toonMaterial(0xffd9a0, { emissive: PALETTE.amber, emissiveIntensity: 1.6 }));

  const cx = layout.centreX;
  const ground = -layout.plinthHeight;
  const t0 = layout.tiers[0]!;

  // Stone plinth: the ground-floor plan, a little larger, from the ground up to the floor.
  const plinthW = t0.width + PLINTH_GROW;
  const plinthB = t0.bulge + PLINTH_BULGE;
  kit.mesh(baySlabGeometry(plinthW, plinthB, layout.plinthHeight - 0.06), mats.stone, group, cx, ground, 0).name = 'plinth';
  // Front steps between columns A and B, clear of the column letters.
  const stepX = layout.gridLeft + ROOM_SPACING_X;
  const stepZ = arcFrontZ(plinthW, plinthB, stepX - cx) - 0.1;
  for (let k = 0; k < 3; k++) {
    const h = layout.plinthHeight * (1 - (k + 1) / 4);
    const d = 0.3 * (k + 1) + 0.1;
    kit.mesh(new THREE.BoxGeometry(1.5 - k * 0.04, h, d), mats.stone, group, stepX, ground + h / 2, stepZ + d / 2);
  }

  // Shell parts.
  const parts: Array<TiersPart | MansardPart | TowersPart | StaircasePart | ChimneysPart> = [];
  const tiers = createTiersPart(group, layout, mats);
  const mansard = createMansardPart(group, layout, mats, { centralShutters: options.finale !== true });
  const towers = createTowersPart(group, layout, mats);
  const stairs = layout.floors > 1 ? createStaircasePart(group, layout, mats) : null;
  const chimneys = createChimneysPart(group, layout, mats);
  parts.push(tiers, mansard, towers, chimneys);
  if (stairs) parts.push(stairs);

  // Closed dark windows in the empty slots: a shuttered front with a pane and closed blinds.
  const windowSpots: THREE.Vector3[] = [];
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      if (options.occupied.has(`${c},${f}`)) continue;
      const x = c * ROOM_SPACING_X;
      const y = f * ROOM_SPACING_Y + ROOM_HEIGHT / 2;
      const zf = ROOM_DEPTH / 2;
      kit.mesh(new THREE.BoxGeometry(ROOM_WIDTH, ROOM_HEIGHT, 0.14), mats.wall, group, x, y, zf);
      kit.mesh(new THREE.PlaneGeometry(1.0, 1.25), darkGlass, group, x, y + 0.1, zf + 0.08);
      for (let s = 0; s < 5; s++) kit.mesh(new THREE.BoxGeometry(1.0, 0.05, 0.03), mats.wood, group, x, y + 0.6 - s * 0.2, zf + 0.1);
      kit.mesh(new THREE.BoxGeometry(0.06, 1.25, 0.04), mats.brass, group, x, y + 0.1, zf + 0.09);
      windowSpots.push(new THREE.Vector3(x, y + 0.1, zf + 0.12));
    }
  }

  // A small lantern on a wrought-iron bracket on the Side_Tower, between its floor windows. Its one point
  // light is the facade's only light until the Lanterns of task 4.
  const s = layout.sideTower;
  const lanternAt = new THREE.Vector3(s.x + 0.55, PITCH_Y - 0.25, s.z + s.radius + 0.35);
  kit.mesh(new THREE.BoxGeometry(0.06, 0.06, 0.55), mats.wood, group, lanternAt.x, lanternAt.y + 0.32, lanternAt.z - 0.25);
  const lantern = new THREE.Group();
  lantern.position.copy(lanternAt);
  group.add(lantern);
  kit.mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), lanternMat, lantern);
  const capGeo = new THREE.CylinderGeometry(0.02, 0.22, 0.16, 4);
  const cap = kit.mesh(capGeo, mats.wood, lantern, 0, 0.25, 0);
  cap.rotation.y = Math.PI / 4;
  const lanternLight = new THREE.PointLight(PALETTE.amber, LANTERN_LIGHT_INTENSITY, LANTERN_LIGHT_DISTANCE, 2);
  lanternLight.position.set(0, 0, 0.25);
  lanternLight.castShadow = false;
  lantern.add(lanternLight);

  scene.add(group);

  // Anchors for the roof dressing and later tasks.
  const sign = signCentre(layout);
  const signPosition = new THREE.Vector3(sign.x, sign.y, sign.z);
  const topTier = layout.tiers[layout.tiers.length - 1]!;
  const eaveZ = arcFrontZ(topTier.width, topTier.bulge, 0) + 0.08;
  const eaveHalf = topTier.width / 2 - 0.6;
  const eave = {
    left: new THREE.Vector3(cx - eaveHalf, layout.gridTop - 0.06, eaveZ),
    right: new THREE.Vector3(cx + eaveHalf, layout.gridTop - 0.06, eaveZ),
  };
  const opening = mansard.opening;
  const dormer = { centre: opening.base.clone(), width: opening.width, height: opening.height };
  const stairSteps = stairs ? stairs.steps : [];
  const lanternSpots: LanternSpot[] = [
    { at: lanternAt.clone(), kind: 'hanging' },
    { at: new THREE.Vector3(layout.gridLeft - 0.2, (floors - 1) * PITCH_Y + 2.3, bayFrontAt(layout, floors - 1, layout.gridLeft) + 0.3), kind: 'hanging' },
    { at: new THREE.Vector3(layout.gridRight + 0.2, (floors - 1) * PITCH_Y + 2.3, bayFrontAt(layout, floors - 1, layout.gridRight) + 0.3), kind: 'hanging' },
    { at: new THREE.Vector3(stepX - 0.75, ground, stepZ + 0.3), kind: 'standing' },
    { at: new THREE.Vector3(stepX + 0.55, ground, stepZ + 0.3), kind: 'standing' },
  ];

  // Frame box: the room grid with its column letters and floor numbers, the Mansard and the central
  // Dormer's cap. Turret tips, chimney tops, the tower cap and the Staircase may be cropped. In depth it
  // spans only the room fronts (the backs are never seen), so the fit is not loosened by the perspective of
  // corners that hold nothing.
  const central = layout.dormers.find((d) => d.central)!;
  const frameBox = new THREE.Box3(
    new THREE.Vector3(Math.min(layout.gridLeft - 0.45, cx - layout.mansard.width / 2), LETTER_Y - 0.36, -0.4),
    new THREE.Vector3(
      Math.max(layout.gridRight + 0.1, cx + layout.mansard.width / 2),
      central.y + central.height + 0.3,
      ROOM_DEPTH / 2 + 0.2,
    ),
  );
  // Bounds: everything, including the Staircase, the tower, the turret finials, chimneys and the Sign.
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  for (const p of towers.finials) bounds.expandByPoint(p);
  for (const p of chimneys.tops) bounds.expandByPoint(p);
  bounds.union(frameBox);
  bounds.expandByPoint(new THREE.Vector3(cx, ground, BAY_BACK_Z));
  bounds.expandByPoint(new THREE.Vector3(cx, ground, arcFrontZ(plinthW, plinthB, 0)));
  const st = layout.staircase;
  bounds.expandByPoint(new THREE.Vector3(st.centreX + st.radius + 0.6, ground, st.centreZ + st.radius + 0.6));
  bounds.expandByPoint(new THREE.Vector3(s.x - s.radius - 0.2, ground, s.z + s.radius));
  bounds.expandByPoint(signPosition);

  let reducedMotion = false;
  let intensity = LANTERN_LIGHT_INTENSITY;
  let hauntDim = 1;
  // The Lantern light goes fully out with the haunt (the glass keeps a faint glow through `hauntDim`).
  let lanternOn = 1;
  let lastK = 1;
  const glassMat = mats.glass as THREE.MeshToonMaterial;
  const apply = (k: number): void => {
    lastK = k;
    intensity = LANTERN_LIGHT_INTENSITY * k * lanternOn;
    lanternLight.intensity = intensity;
    lanternMat.emissiveIntensity = 1.6 * Math.min(1.3, k) * hauntDim;
  };

  return {
    bounds,
    frameBox,
    signPosition,
    windowSpots,
    chimneyTops: chimneys.tops,
    eave,
    layout,
    dormer,
    lanternSpots,
    stairSteps,
    railY(floor: number): number {
      return Math.max(0, Math.min(floors - 1, floor)) * PITCH_Y + RAIL_HEIGHT;
    },
    bayFront(floor: number, x: number): number {
      return bayFrontAt(layout, floor, x);
    },
    plinthFront(x: number): number {
      return arcFrontZ(plinthW, plinthB, x - cx);
    },
    tick(timeSec: number, lightScale = 1): void {
      if (reducedMotion) return;
      apply(lanternFlicker(timeSec) * lightScale);
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) apply(1);
    },
    setHaunt(k: number): void {
      const c = Math.min(1, Math.max(0, Number.isFinite(k) ? k : 0));
      hauntDim = 1 - 0.75 * c;
      lanternOn = 1 - c;
      glassMat.emissiveIntensity = 0.9 * hauntDim;
      apply(reducedMotion ? 1 : lastK);
    },
    get lanternIntensity(): number {
      return intensity;
    },
    dispose(): void {
      scene.remove(group);
      for (const p of parts) p.dispose();
      kit.dispose();
      for (const t of textures) t.dispose();
      lanternLight.dispose();
    },
  };
}
