// Hotel root (design Component 13). Owns the Three.js scene, the camera that looks up at the Mansion and
// drifts slowly, the post-processing chain and the render loop. It reads only SceneState plus static Level
// geometry, never cell text and never the Evaluator. It builds every part (rooms, guests, corridors, the
// Mansion facade, sign, roof, lightning, eyes, fog, shadow figure, loop ring, thirteenth room, yard and
// lanterns) on `loadLevel`, diffs each SceneState into them on `update`, and runs the haunting, the solve
// celebration, the level moments and the Finale.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { SceneState } from '../../scene/deriveSceneState';
import type { LevelMoment, LevelSchema } from '../../level/schema';
import { CAMERA_FOV_DEG, PALETTE } from './palette';
import {
  HEMI_GROUND,
  HEMI_INTENSITY,
  HEMI_SKY,
  MOON_LIGHT_COLOR,
  MOON_LIGHT_INTENSITY,
  RIM_LIGHT_INTENSITY,
  pointLightPlan,
} from './lights';
import { BASE_ANGLES, BUILDING_TILT, buildingMatrix, buildingTilt, cameraPositionFor, driftAngles, fitCameraDistance } from './camera';
import { PLINTH_HEIGHT } from './parts/shell/layout';
import { VignetteShader } from './vignette';
import { createRoomPart, slotIndex, variantForSlot, type RoomPart } from './parts/room';
import { allSlots, cellToSlot, slotToCell, slotWorldCenter, SLOT_INNER_HEIGHT, SLOT_PITCH_X } from './slots';
import { createAxesPart, type AxesPart } from './parts/axes';
import { createFacadePart, LETTER_Y, type FacadePart } from './parts/facade';
import { createBackdropPart, HORIZON_Z, MOON_POSITION } from './parts/backdrop';
import { createSignPart, type SignPart } from './parts/sign';
import { createRoofPart, type RoofPart } from './parts/roof';
import { createGuestPart, GLIDE_MAX_SECONDS, type GuestPart } from './parts/guest';
import { createCorridorPart, type CorridorPart } from './parts/corridor';
import { createLightningPart, type LightningPart } from './parts/lightning';
import { createParticlePool, type ParticlePool } from './parts/particles';
import { createCelebrationPart, type CelebrationPart } from './parts/celebration';
import { diffJuice, type JuiceAction } from './juice';
import { EASTER_EGG_SECONDS, easterEggLightScale } from './parts/easterEgg';
import { createSlotPointer, type SlotHover, type SlotPointerCallbacks } from './hover';
import { createEyesPart, sleepyEyeCells, type EyesPart } from './parts/eyes';
import { createFogPart, type FogPart } from './parts/fog';
import { SKY_SECONDS, hauntMix, lampReturnDelay, loopFlicker, stormShake } from './haunt';
import { createShadowPart, type ShadowPart } from './parts/shadow';
import { createThirteenthPart, type ThirteenthPart } from './parts/thirteenth';
import { CAMERA_LIFT, FLY_SECONDS, cameraLift, finaleStepsDue, type FinaleStep } from './finale';
import type { ModelLibrary } from './models/library';
import { createLanternsPart, type LanternsPart } from './parts/lanterns';
import { FENCE_OFFSET, createYardPart, yardLayout, type YardPart } from './parts/yard';
import { createBranchesPart } from './parts/branches';
import { ROOM_DEPTH } from './parts/room';
import { createLoopRingPart, LOOP_RING_Z, type LoopRingPart } from './parts/loopRing';
import { bubbleFit, separateBubbles, SPEECH_HEIGHT, SPEECH_WIDTH, type BubbleRect, type SpeechPart } from './parts/speech';

/** How long a ghost's Failure_Line or Tutorial line stays in its Speech_Bubble (Mansion 17.1). */
export const SAY_SECONDS = 6;

/** A soft cyan ring sprite (the Coach_Mark in the Hotel). Drawn on a canvas; never tone mapped. */
function createCoachRing(scene: THREE.Scene): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.strokeStyle = 'rgba(95, 243, 255, 0.9)';
    ctx.shadowColor = '#5ff3ff';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 216, 40);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, toneMapped: false });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'coach-ring';
  sprite.renderOrder = 10;
  sprite.visible = false;
  scene.add(sprite);
  return sprite;
}

export type Hotel = {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  /** Build Room parts and one Guest part per guestId from static Level geometry. */
  loadLevel(level: LevelSchema): void;
  /** Receive a new SceneState. Parts diff against it as they are added. */
  update(state: SceneState): void;
  setReducedMotion(on: boolean): void;
  /**
   * Celebrate a solved Level: confetti and bats from the roof and a pulse of every lit window, then `cb`
   * (the Complete_Card). Under reduced motion: a steady brightening and `cb` at once. While the Finale runs
   * (a Level with `finale`) `cb` waits for the Finale to end (the End_Card); once the room is open it runs at once.
   */
  celebrate(cb: () => void): void;
  /** Run `cb` once no Guest is walking (at once if none is). Level completion waits for arrival. */
  whenGuestsSettled(cb: () => void): void;
  /** Report the Slot under the pointer as a Cell address, or null when none. Replaces any earlier callback. */
  onSlotHover(cb: (address: string | null) => void): void;
  /** A click on a Slot (Mansion 13.1). The callback carries a Cell address only. */
  onSlotClick(cb: (cell: string) => void): void;
  /** The Guest in (or else the first Guest) shrugs: an insert would pass the 64-character limit. */
  shrugAt(cell: string): void;
  /** A drag from one Slot to another (Mansion 13.3). */
  onSlotDrag(cb: (from: string, to: string) => void): void;
  /** Screen rectangle of a Slot's Arch_Opening in Hotel-panel pixels, or null. */
  slotScreenRect(cell: string): { x: number; y: number; width: number; height: number } | null;
  /**
   * Receive the loaded Model_Library and place the furniture, Lanterns and Yard from it at once (models
   * that arrive after the first render appear when ready). Every later `loadLevel` places them again.
   */
  setModels(library: ModelLibrary): void;
  /** The stored Model_Library, or null before `setModels`. */
  readonly models: ModelLibrary | null;
  dispose(): void;
};

// The camera framing lives in camera.ts; these names stay importable from the Hotel for older callers.
export { cameraPositionFor, fitCameraDistance, slotPixelWidth, FILL_HEIGHT, FILL_WIDTH_MAX, BUILDING_TILT } from './camera';

/**
 * Bloom settings (Mansion 4.4: gentle, strength 0.4, at most 0.45). The threshold sits just under full white,
 * and only light sources (windows, lanterns, candles; later neon, path and ring) use `toneMapped: false`
 * colours above 1, so only they bloom. Ghosts, the moon and speech bubbles
 * stay below it and keep their faces and text readable.
 */
export const BLOOM_STRENGTH = 0.4;
export const BLOOM_THRESHOLD = 0.98;
export const BLOOM_RADIUS = 0.5;
/** The front fog layer lies a little in front of the Yard fence (Mansion 8.5). */
export const FOG_FRONT_OFFSET = FENCE_OFFSET + 1.6;
/** Where the moon sits on screen, in normalised device coordinates: the upper right, clear of the roof. */
export const MOON_SCREEN = { x: 0.78, y: 0.8 } as const;

/**
 * World point on the plane `z = planeZ` that the camera shows at normalised device coordinates (ndcX, ndcY).
 * Pure apart from reading the camera's matrices.
 */
export function moonWorldPosition(
  camera: THREE.Camera,
  ndcX: number,
  ndcY: number,
  planeZ: number,
): THREE.Vector3 {
  const near = new THREE.Vector3(ndcX, ndcY, -1).unproject(camera);
  const far = new THREE.Vector3(ndcX, ndcY, 1).unproject(camera);
  const dir = far.sub(near);
  const t = Math.abs(dir.z) < 1e-9 ? 0 : (planeZ - near.z) / dir.z;
  return near.addScaledVector(dir, t);
}

export type HotelOptions = {
  /** Show Far_Lightning and the Moon_Bat on the first frame instead of waiting 20 to 40 s (debug query `flash=1`). */
  forceFlash?: boolean;
  /** Called when a Guest starts a Glide along a Ribbon (the whoosh). */
  onGlideStart?: () => void;
  /** Accessible name of the canvas. The copy comes from the caller. */
  label?: string;
};

export function createHotel(
  container: HTMLElement,
  width: number,
  height: number,
  options: HotelOptions = {},
): Hotel {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (options.label) {
    // A named image for screen readers; the reception desk is the way to play without sight.
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.setAttribute('aria-label', options.label);
  }
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PALETTE.nightHorizon);

  const target = new THREE.Vector3(2, 2, 0);
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, width / height, 0.1, 200);
  camera.position.copy(cameraPositionFor(target));
  camera.lookAt(target);

  // Night light: a soft hemisphere (navy sky over a wine ground bounce) keeps unlit Rooms readable teal-blue;
  // the cool moon light is the one shadow caster; the Moon_Rim_Light outlines the roof from behind.
  const ambient = new THREE.HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY);
  ambient.name = 'hemisphere';
  scene.add(ambient);
  const moon = new THREE.DirectionalLight(MOON_LIGHT_COLOR, MOON_LIGHT_INTENSITY);
  moon.name = 'moon-light';
  moon.position.set(-6, 14, 10);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.04; // no striped acne on the facade boxes
  const sc = moon.shadow.camera;
  sc.left = -12;
  sc.right = 12;
  sc.top = 12;
  sc.bottom = -8;
  sc.updateProjectionMatrix();
  scene.add(moon);
  const rim = new THREE.DirectionalLight(PALETTE.rimBlue, RIM_LIGHT_INTENSITY);
  rim.name = 'moon-rim-light';
  rim.position.set(4, 18, -14);
  rim.castShadow = false;
  scene.add(rim);

  const backdrop = createBackdropPart(scene);
  // The Branch_Frame hangs off the camera, so the camera joins the scene graph.
  scene.add(camera);
  const branches = createBranchesPart(camera);

  // The building: everything that belongs to the Hotel hangs off `building`, which leans a few degrees
  // about its own centre. `pivot` sits at the building centre; `building` is offset back by the same amount.
  const pivot = new THREE.Group();
  pivot.name = 'pivot';
  pivot.rotation.z = BUILDING_TILT;
  scene.add(pivot);
  const building = new THREE.Group();
  building.name = 'building';
  pivot.add(building);

  const composer = new EffectComposer(renderer);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(VignetteShader));
  composer.addPass(new OutputPass());

  let reducedMotion = false;
  // The Model_Library from setModels: furniture, Lanterns and the Yard are placed from it.
  let models: ModelLibrary | null = null;
  // Seconds since the Easter egg fired, or null when idle. `lastEggTick` detects a new egg in SceneState.
  let eggElapsed: number | null = null;
  let lastEggTick = 0;
  let running = true;
  let frame = 0;
  const clock = new THREE.Clock();

  // Parts owned by the root. One Guest part per guestId; Room parts never create Guests.
  let roomParts = new Map<string, RoomPart>();
  let roomPositions = new Map<string, THREE.Vector3>();
  // Rooms that widen (`span` above 1): the Slots they cover, nearest first, for hiding Empty_Slots.
  let wideRooms = new Map<string, { span: number; covered: Array<{ part: RoomPart; distance: number }> }>();
  // World centre of every Slot by Cell address (Rooms and Empty_Slots), for ghost pupils.
  const slotPositions = new Map<string, THREE.Vector3>();
  let guestParts = new Map<string, GuestPart>();
  // One Corridor part per SceneState.corridors[] entry, keyed "from->to".
  let corridorParts = new Map<string, CorridorPart>();
  // Room id by Cell address for the current Level (static geometry), used by shrugAt.
  let roomIdByCell = new Map<string, string>();
  // Dashed preview Light_Paths for the open Draft (scene.guide.preview), keyed the same way.
  let previewParts = new Map<string, CorridorPart>();
  // The Loop_Ring of the current haunting, and the Loop_Rooms it was last shown through.
  let loopRing: LoopRingPart | null = null;
  let shownRingKey = '';
  const guestRoomIds = new Map<string, string>();
  // The roof Sign: one per loaded Level, flickering from load.
  let signPart: SignPart | null = null;
  // Far_Lightning and the Moon_Bat come every 20 to 40 s in the calm state (the Storm uses it while haunted).
  // It lives in the scene itself so the bat shares the moon's frame. Never runs under reduced motion.
  const lightning: LightningPart = createLightningPart(scene);
  if (options.forceFlash) lightning.forceFlash();
  // Sparkles and confetti: one fixed pool for the whole Hotel.
  const particles: ParticlePool = createParticlePool(building);
  // The solve celebration, rebuilt with every Level (it starts from the roof).
  let celebration: CelebrationPart | null = null;
  // The SceneState last answered, so the next one can be diffed into bounces, pops, cheers and shrugs.
  let prevScene: SceneState | null = null;
  // The ghost's Failure_Line or Tutorial line (scene.guide.say), on show until `until` (clock seconds).
  let saying: { guestId: string; until: number } | null = null;
  let lastSayTick = 0;
  // The Coach_Mark ring in front of a Slot (scene.guide.coachCell), built on first use.
  let coachRing: THREE.Sprite | null = null;
  let facade: FacadePart | null = null;
  let roofPart: RoofPart | null = null;
  let axes: AxesPart | null = null;
  // Furnished, unlit Empty_Slot parts (one per Grid Cell without a Room).
  let emptyParts: RoomPart[] = [];
  // Every Slot part (Room or Empty_Slot) by Cell address, for the selection frame and for hover.
  const slotParts = new Map<string, RoomPart>();
  let highlightedCell: string | null = null;
  // Haunting: the eased haunt strength, the eyes, and the lamps that come back one by one.
  let hauntK = 0;
  let hauntActive = false;
  let hauntFromK = 0;
  let hauntDir = 1;
  let hauntElapsed = SKY_SECONDS;
  let eyes: EyesPart | null = null;
  // Calm-state eyes: every Slot with its Room id (null for an Empty_Slot), and the Slots that get Sleepy_Eyes.
  let eyeSlots: Array<{ cell: string; roomId: string | null }> = [];
  let sleepyCells = new Set<string>();
  let fog: FogPart | null = null;
  let lastEndTick = 0;
  // The Shadow_Figure behind the roof, the last startTick answered, and the camera position before any shake.
  let shadow: ShadowPart | null = null;
  let lastStartTick = 0;
  const cameraBase = new THREE.Vector3().copy(camera.position);
  // Loop_Rooms of the current haunting (room id to index in cycle order), and the loop each Guest is running.
  let loopIndex = new Map<string, number>();
  const guestLoops = new Map<string, string>();
  let roomOrder: string[] = [];
  const lampReturns = new Map<string, number>();
  // Rooms whose lamp has already come back while the sky is still easing down.
  const lampsBack = new Set<string>();
  let appliedK = -1;
  const calmAmbient = new THREE.Color(HEMI_SKY);
  const hauntAmbient = new THREE.Color(0xffa8b0);
  const calmBackground = new THREE.Color(PALETTE.nightHorizon);
  const hauntBackground = new THREE.Color(PALETTE.hauntSkyBottom);
  // The Finale: the Thirteenth_Room above the roof, the state of the sequence and the End_Card callback.
  let thirteenth: ThirteenthPart | null = null;
  let finaleState: 'idle' | 'running' | 'open' = 'idle';
  // The loaded Level's own solve moment (handover 18), static Level data like its geometry.
  let levelMoment: LevelMoment | null = null;
  // `still`: reduced motion. The room shows open at once, nothing moves, and only the 5 s wait runs.
  let finaleTimeline: { elapsed: number; last: number; still: boolean } | null = null;
  // Seconds since the Finale began, for the camera tilt up to the roof; null when the camera is not lifted.
  let finaleLiftElapsed: number | null = null;
  let finaleGuestIds: string[] = [];
  let finaleDone: (() => void) | null = null;
  let slotHover: SlotHover | null = null;
  // One pointer helper serves hover, click and drag; callbacks are filled in by onSlotHover/Click/Drag.
  const pointerCallbacks: SlotPointerCallbacks = {};
  const panelSize = { width, height };
  const ensurePointer = (): void => {
    if (slotHover) return;
    slotHover = createSlotPointer(
      renderer.domElement,
      () => camera,
      () => [...slotParts.values()].filter((p) => !p.hidden).map((p) => p.hit),
      pointerCallbacks,
    );
  };
  // Lanterns (they own the two entrance Lantern lights; the third belongs to the Side_Tower lantern of the
  // facade) and the Yard, placed from the Model_Library on every loadLevel and again on setModels.
  let lanterns: LanternsPart | null = null;
  let yard: YardPart | null = null;
  let placeDressing: (() => void) | null = null;
  const disposeDressing = (): void => {
    lanterns?.dispose();
    lanterns = null;
    yard?.dispose();
    yard = null;
  };
  const disposeParts = (): void => {
    disposeDressing();
    placeDressing = null;
    for (const p of roomParts.values()) p.dispose();
    for (const p of emptyParts) p.dispose();
    for (const p of guestParts.values()) p.dispose();
    for (const p of corridorParts.values()) p.dispose();
    for (const p of previewParts.values()) p.dispose();
    previewParts = new Map();
    loopRing?.dispose();
    loopRing = null;
    shownRingKey = '';
    signPart?.dispose();
    signPart = null;
    celebration?.dispose();
    celebration = null;
    roofPart?.dispose();
    roofPart = null;
    axes?.dispose();
    axes = null;
    emptyParts = [];
    facade?.dispose();
    facade = null;
    roomParts = new Map();
    guestParts = new Map();
    corridorParts = new Map();
    guestRoomIds.clear();
    roomPositions = new Map();
    wideRooms = new Map();
    slotPositions.clear();
    slotParts.clear();
    highlightedCell = null;
    prevScene = null;
    saying = null;
    if (coachRing) coachRing.visible = false;
    eyes?.dispose();
    eyes = null;
    eyeSlots = [];
    sleepyCells = new Set();
    fog?.dispose();
    fog = null;
    shadow?.dispose();
    shadow = null;
    thirteenth?.dispose();
    thirteenth = null;
    finaleState = 'idle';
    finaleTimeline = null;
    finaleLiftElapsed = null;
    finaleGuestIds = [];
    finaleDone = null;
    // lastStartTick and lastEndTick are kept: the haunted ticks in SceneState count up over the whole
    // session, so resetting them here replayed the storm and the lamp return on every later Level.
    hauntK = 0;
    hauntActive = false;
    hauntFromK = 0;
    hauntElapsed = SKY_SECONDS;
    loopIndex = new Map();
    guestLoops.clear();
    roomOrder = [];
    lampReturns.clear();
    lampsBack.clear();
    applyHaunt(0, true);
  };

  // Apply the eased haunt strength to everything that dims or tints with it.
  function applyHaunt(k: number, force = false): void {
    if (!force && k === appliedK) return;
    appliedK = k;
    backdrop.setHaunt(k);
    facade?.setHaunt(k);
    signPart?.setHaunt(k);
    roofPart?.setHaunt(k);
    rim.intensity = RIM_LIGHT_INTENSITY * (1 - 0.6 * k);
    lanterns?.setHaunt(k);
    yard?.setHaunt(hauntActive ? 1 : 0, [...loopIndex.keys()]);
    fog?.setHaunt(k);
    ambient.color.copy(calmAmbient).lerp(hauntAmbient, k);
    (scene.background as THREE.Color).copy(calmBackground).lerp(hauntBackground, k);
  }
  const setHauntTarget = (active: boolean): void => {
    if (active === hauntActive) return;
    hauntActive = active;
    if (active) lampsBack.clear();
    if (reducedMotion) {
      hauntK = active ? 1 : 0;
      hauntElapsed = SKY_SECONDS;
      return;
    }
    hauntFromK = hauntK;
    hauntDir = active ? 1 : -1;
    hauntElapsed = 0;
  };

  // Frame the room grid, the Mansard and the central Dormer from a little below and to the side. The
  // distance is fitted once for the worst of the extreme Drift angles; the render loop then only turns the
  // camera round the same target.
  let buildingCentreX = 0;
  let buildingFloors = 3;
  let cameraDistance = 40;
  const liftLook = new THREE.Vector3();
  const roomWorld = new THREE.Vector3();
  // `lift` 0..1 tilts the camera up to the Thirteenth_Room during the Finale (play-test 16, item 3).
  const placeCamera = (angles: { azimuthDeg: number; elevationDeg: number }, lift = 0): void => {
    let look = target;
    let view = angles;
    let distance = cameraDistance;
    if (lift > 0 && thirteenth) {
      thirteenth.object.getWorldPosition(roomWorld);
      look = liftLook.copy(target).lerp(roomWorld, CAMERA_LIFT.towardRoom * lift);
      view = { azimuthDeg: angles.azimuthDeg, elevationDeg: angles.elevationDeg + CAMERA_LIFT.elevationDeg * lift };
      distance = cameraDistance * (1 - CAMERA_LIFT.closer * lift);
    }
    cameraBase.copy(cameraPositionFor(look, view, distance));
    camera.position.copy(cameraBase);
    camera.lookAt(look);
    camera.updateMatrixWorld(true);
  };
  const fitCamera = (): void => {
    if (!facade) return;
    // The frame box is in the building frame; the building stands on its plinth and leans a little.
    const box = facade.frameBox.clone().applyMatrix4(buildingMatrix(buildingCentreX, buildingFloors));
    box.getCenter(target);
    cameraDistance = fitCameraDistance(box, camera.aspect);
    camera.updateProjectionMatrix();
    placeCamera(BASE_ANGLES);
    backdrop.setMoonPosition(moonWorldPosition(camera, MOON_SCREEN.x, MOON_SCREEN.y, MOON_POSITION.z));
  };

  // Finale helpers. The sequence runs from `finaleTimeline` in the render loop (see runFinaleStep).
  const flyGuests = (seconds: number): void => {
    if (!thirteenth) return;
    finaleGuestIds.forEach((id, i) => {
      guestParts.get(id)?.flyTo(thirteenth!.guestAnchor(i, finaleGuestIds.length), seconds);
    });
  };
  const showFinaleOpen = (): void => {
    thirteenth?.open();
    flyGuests(0);
    finaleTimeline = null;
    finaleState = 'open';
  };
  const completeFinale = (): void => {
    showFinaleOpen();
    const cb = finaleDone;
    finaleDone = null;
    cb?.();
  };
  const endFinale = (): void => {
    thirteenth?.close();
    for (const p of guestParts.values()) p.stopFly();
    celebration?.reset();
    shadow?.sink();
    finaleTimeline = null;
    finaleLiftElapsed = null;
    finaleDone = null;
    finaleState = 'idle';
  };
  const runFinaleStep = (step: FinaleStep): void => {
    if (step === 'burst') celebration?.start(() => {}, { big: true });
    else if (step === 'rise') shadow?.rise();
    else if (step === 'fly') flyGuests(FLY_SECONDS);
    else if (step === 'tipHat') shadow?.tipHat();
    else if (step === 'sink') shadow?.sink();
    else if (step === 'done') completeFinale();
  };

  // Speech_Bubbles on screen (play-test 16, item 5): each is grown until its text is at least
  // SPEECH_MIN_FONT_PX tall at the current canvas size, then lifted clear of the bubbles below it.
  const bubbleSize = new THREE.Vector2();
  const bubbleA = new THREE.Vector3();
  const bubbleB = new THREE.Vector3();
  const layoutBubbles = (): void => {
    renderer.getSize(bubbleSize);
    const w = bubbleSize.x;
    const h = bubbleSize.y;
    const shown: { speech: SpeechPart; fit: number; pxPerUnit: number }[] = [];
    const rects: BubbleRect[] = [];
    for (const g of guestParts.values()) {
      const s = g.speech;
      if (!s.visible) continue;
      s.holder.updateWorldMatrix(true, false);
      bubbleA.copy(s.anchor);
      s.holder.localToWorld(bubbleA).project(camera);
      bubbleB.copy(s.anchor).setY(s.anchor.y + 1);
      s.holder.localToWorld(bubbleB).project(camera);
      const pxPerUnit = Math.abs(bubbleA.y - bubbleB.y) * (h / 2);
      if (!(pxPerUnit > 0)) continue;
      const fit = bubbleFit(pxPerUnit);
      const x = ((bubbleA.x + 1) / 2) * w;
      // Centre after growing upwards from the bottom edge.
      const y = ((1 - bubbleA.y) / 2) * h - ((fit - 1) * SPEECH_HEIGHT * pxPerUnit) / 2;
      shown.push({ speech: s, fit, pxPerUnit });
      rects.push({ x, y, w: SPEECH_WIDTH * fit * pxPerUnit, h: SPEECH_HEIGHT * fit * pxPerUnit });
    }
    const lifts = separateBubbles(rects);
    shown.forEach((b, i) => b.speech.setFit(b.fit, lifts[i]! / b.pxPerUnit));
  };

  const loop = (): void => {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const dt = clock.getDelta();
    const now = clock.elapsedTime;
    // Easter egg: every Hotel light stutters for 1 s. Never runs under reduced motion.
    let eggScale = 1;
    if (eggElapsed !== null) {
      eggElapsed += dt;
      if (eggElapsed >= EASTER_EGG_SECONDS || reducedMotion) eggElapsed = null;
      else eggScale = easterEggLightScale(eggElapsed);
    }
    celebration?.tick(dt);
    // A ghost's line lasts SAY_SECONDS, then its Wish returns.
    if (saying && now >= saying.until) {
      guestParts.get(saying.guestId)?.setSay(null);
      saying = null;
    }
    // The Finale: unfold the room every frame and start each step once, in order.
    if (finaleTimeline !== null) {
      const from = finaleTimeline.last;
      finaleTimeline.elapsed += Math.min(dt, 0.1);
      finaleTimeline.last = finaleTimeline.elapsed;
      const still = finaleTimeline.still;
      if (!still) thirteenth?.unfold(finaleTimeline.elapsed);
      for (const step of finaleStepsDue(from, finaleTimeline.elapsed)) {
        // Under reduced motion the room is already open and nothing moves; only the wait runs out.
        if (still && step !== 'done') continue;
        runFinaleStep(step);
        if (finaleTimeline === null) break;
      }
    }
    if (finaleLiftElapsed !== null) finaleLiftElapsed += Math.min(dt, 0.1);
    // Haunt strength eases over SKY_SECONDS toward the target.
    if (hauntElapsed < SKY_SECONDS) {
      hauntElapsed += dt;
      const m = hauntMix(hauntElapsed, hauntDir);
      hauntK = hauntDir > 0 ? hauntFromK + (1 - hauntFromK) * m : hauntFromK * m;
    }
    applyHaunt(hauntK);
    // Lamps: all out with the haunt; after it ends they come back one by one (lampReturnDelay apart).
    for (const [id, part] of roomParts) {
      const at = lampReturns.get(id);
      if (at !== undefined && now < at) {
        part.setHaunted(1, 0);
        continue;
      }
      if (at !== undefined) {
        lampReturns.delete(id);
        lampsBack.add(id);
        part.setHaunted(0, 0);
        const where = roomPositions.get(id);
        if (part.lampLevel > 0) part.popLamp();
        if (where && part.lampLevel > 0) particles.emit('sparkle', { x: where.x, y: where.y, z: where.z + 1.2 }, 24);
        continue;
      }
      const loopAt = loopIndex.get(id);
      const flicker = hauntActive && !reducedMotion && loopAt !== undefined ? loopFlicker(now, loopAt) : 0;
      part.setHaunted(lampsBack.has(id) ? 0 : hauntK, flicker);
    }
    if (eyes) {
      if (hauntActive) {
        for (const [cell, part] of slotParts) eyes.setMode(cell, part.hidden ? 'off' : 'red');
      } else {
        // Calm: Sleepy_Eyes only in unlit Slots that hold no Guest (the Guest's own drowsy eyes cover the rest).
        for (const [cell, part] of slotParts) eyes.setMode(cell, !part.hidden && sleepyCells.has(cell) ? 'sleepy' : 'off');
      }
      eyes.tick(dt);
    }
    fog?.tick(dt);
    lanterns?.tick(now, eggScale);
    const lightScale = eggScale * (celebration?.lightScale ?? 1);
    for (const p of roomParts.values()) p.tick(now, lightScale);
    // An Empty_Slot disappears once the widening Room reaches it, and comes back when the Room narrows.
    for (const [roomId, wide] of wideRooms) {
      const now2 = roomParts.get(roomId)?.widthNow ?? 1;
      for (const c of wide.covered) c.part.setHidden(now2 >= 2 * c.distance + 0.2);
    }
    for (const p of guestParts.values()) p.tick(now);
    for (const p of corridorParts.values()) p.tick(now);
    loopRing?.tick(dt);
    signPart?.tick(now, eggScale);
    facade?.tick(now, eggScale);
    roofPart?.tick(now);
    backdrop.tick(now);
    // Far_Lightning brightens the sky a little (at most 0.15); the Storm brightens it fully.
    backdrop.setFlash(Math.max(lightning.intensity, lightning.farBrightening / 0.5));
    lightning.tick(dt * 1000, reducedMotion);
    // Camera: a slow Drift round the target (none under reduced motion), then the Storm shake on top (0.25 s,
    // 0.05 at most, never under reduced motion). Hover reads this live camera every frame.
    if (facade) {
      const lift = finaleLiftElapsed === null ? 0 : cameraLift(finaleLiftElapsed, reducedMotion);
      placeCamera(reducedMotion ? BASE_ANGLES : driftAngles(now), lift);
    }
    const shake = !reducedMotion && lightning.stormElapsed >= 0 ? stormShake(lightning.stormElapsed) : null;
    camera.position.set(cameraBase.x + (shake?.x ?? 0), cameraBase.y + (shake?.y ?? 0), cameraBase.z);
    camera.updateMatrixWorld(true);
    shadow?.tick(dt);
    layoutBubbles();
    particles.tick(dt);
    slotHover?.flush();
    composer.render(dt);
  };
  frame = requestAnimationFrame(loop);

  return {
    scene,
    camera,
    loadLevel(level: LevelSchema): void {
      roomIdByCell = new Map(level.rooms.map((room) => [room.cell, room.id] as const));
      levelMoment = level.moment ?? null;
      disposeParts();
      // One Slot per Grid Cell: a Room part where a Room is bound, a furnished unlit Empty_Slot otherwise.
      const columns = Math.max(1, level.grid.columns);
      const floors = Math.max(1, level.grid.rows);
      const byCell = new Map<string, (typeof level.rooms)[number]>();
      for (const room of level.rooms) byCell.set(room.cell, room);
      const emptyPartsByCell = new Map<string, RoomPart>();
      // Point lights are planned once here: one per Room in a Level of at most nine Slots, none in the Sandbox.
      const lightPlan = pointLightPlan(level.grid, level.rooms.length);
      const occupied = new Set<string>();
      for (const slot of allSlots(level.grid)) occupied.add(`${slot.col},${slot.floor}`);
      facade = createFacadePart(building, { columns, floors, occupied, finale: level.finale !== undefined });
      facade.setReducedMotion(reducedMotion);
      const mansion = facade;
      axes = createAxesPart(building, { columns, rows: floors }, SLOT_INNER_HEIGHT / 2, {
        letterY: LETTER_Y,
        letterZ: (x) => mansion.plinthFront(x) + 0.04,
        numberZ: Math.max(mansion.bayFront(0, -SLOT_PITCH_X / 2), mansion.bayFront(1, -SLOT_PITCH_X / 2)) + 0.12,
      });
      for (const slot of allSlots(level.grid)) {
        const room = byCell.get(slot.cell);
        const pos = slotWorldCenter(slot);
        slotPositions.set(slot.cell, pos);
        // The Room_Set comes from the Slot index; a widening Room is always the dining room.
        const variant = variantForSlot(slotIndex(slot.col, slot.floor), room?.span ?? 1);
        if (room) {
          roomPositions.set(room.id, pos);
          const part = createRoomPart(building, room.id, pos, {
            cellName: room.cell,
            variant,
            pointLight: lightPlan.roomLights,
            library: models,
          });
          part.setReducedMotion(reducedMotion);
          roomParts.set(room.id, part);
          slotParts.set(slot.cell, part);
        } else {
          const part = createRoomPart(building, `empty-${slot.cell}`, pos, {
            cellName: slot.cell,
            variant,
            empty: true,
            library: models,
          });
          part.setReducedMotion(reducedMotion);
          emptyParts.push(part);
          emptyPartsByCell.set(slot.cell, part);
          slotParts.set(slot.cell, part);
        }
      }
      for (const room of level.rooms) {
        const span = room.span ?? 1;
        if (span <= 1) continue;
        const here = cellToSlot(room.cell);
        const covered: Array<{ part: RoomPart; distance: number }> = [];
        for (let d = 1; d <= (span - 1) / 2; d++) {
          for (const col of [here.col - d, here.col + d]) {
            const part = emptyPartsByCell.get(slotToCell({ col, floor: here.floor }));
            if (part) covered.push({ part, distance: d });
          }
        }
        wideRooms.set(room.id, { span, covered });
      }
      // One pair of eyes per Slot: inside the window of a Room, in front of the shutters of an Empty_Slot.
      eyes = createEyesPart(
        building,
        allSlots(level.grid).map((slot) => {
          const pos = slotPositions.get(slot.cell)!;
          const isRoom = byCell.has(slot.cell);
          return {
            cell: slot.cell,
            position: new THREE.Vector3(pos.x, pos.y + (isRoom ? 0.52 : 0.25), pos.z + (isRoom ? -1.1 : 1.5)),
          };
        }),
      );
      eyes.setReducedMotion(reducedMotion);
      eyeSlots = allSlots(level.grid).map((slot) => ({ cell: slot.cell, roomId: byCell.get(slot.cell)?.id ?? null }));
      roomOrder = level.rooms
        .slice()
        .sort((a, b) => slotIndex(cellToSlot(a.cell).col, cellToSlot(a.cell).floor) - slotIndex(cellToSlot(b.cell).col, cellToSlot(b.cell).floor))
        .map((r) => r.id);
      if (level.finale !== undefined) {
        // The Thirteenth_Room sits behind the shutters of the central Dormer, so it needs no head room.
        thirteenth = createThirteenthPart(building, {
          base: facade.dormer.centre.clone(),
          width: facade.dormer.width,
          height: facade.dormer.height,
        });
      }
      // The building stands on its plinth and leans a little about the middle of the framed part.
      buildingCentreX = (facade.frameBox.min.x + facade.frameBox.max.x) / 2;
      buildingFloors = floors;
      backdrop.setCentre(buildingCentreX);
      // Lanterns and the Yard: fixed spots from the Mansion layout, placed from the Model_Library (a missing
      // role is left out). The first facade spot is the Side_Tower lantern the facade builds itself.
      const yardSpots = yardLayout({
        columnXs: Array.from({ length: columns }, (_, c) => slotWorldCenter({ col: c, floor: 0 }).x),
        gridLeft: mansion.layout.gridLeft,
        gridRight: mansion.layout.gridRight,
        groundY: -PLINTH_HEIGHT,
        bayFront: (x) => mansion.bayFront(0, x),
        stepX: mansion.layout.gridLeft + SLOT_PITCH_X,
        stairSteps: mansion.stairSteps,
        leftX: mansion.bounds.min.x,
        rightX: mansion.bounds.max.x,
        rooms: level.rooms.map((r) => {
          const p = roomPositions.get(r.id)!;
          return { id: r.id, centre: p, halfWidth: SLOT_PITCH_X / 2 - 0.2, frontZ: p.z + ROOM_DEPTH / 2 };
        }),
      });
      placeDressing = (): void => {
        disposeDressing();
        lanterns = createLanternsPart(building, mansion.lanternSpots.slice(1), models);
        lanterns.setReducedMotion(reducedMotion);
        lanterns.setHaunt(hauntK);
        yard = createYardPart(building, yardSpots, models);
        yard.setHaunt(hauntActive ? 1 : 0, [...loopIndex.keys()]);
      };
      placeDressing();
      pivot.position.set(buildingCentreX, 0, 0);
      pivot.rotation.z = buildingTilt(floors);
      building.position.set(-buildingCentreX, PLINTH_HEIGHT, 0);
      fitCamera();
      // The Shadow_Figure stands behind the roof: its hat top clears the top of the framed Mansion.
      const hotelBox = facade.frameBox;
      const hotelH = hotelBox.max.y - hotelBox.min.y;
      shadow = createShadowPart(building, {
        base: new THREE.Vector3((hotelBox.min.x + hotelBox.max.x) / 2, hotelBox.min.y + hotelH * 0.1, -5),
        height: hotelH * 1.05,
      });
      shadow.setReducedMotion(reducedMotion);
      signPart = createSignPart(building, facade.signPosition);
      signPart.setReducedMotion(reducedMotion);
      // The roof dressing: smoke from the leaning chimney, bats around the moon, a Light_String on the eave.
      roofPart = createRoofPart(building, {
        chimneyTop: facade.chimneyTops[1] ?? facade.chimneyTops[0] ?? facade.signPosition,
        eaveLeft: facade.eave.left,
        eaveRight: facade.eave.right,
        moon: backdrop.moonPosition.clone(),
        columns,
      });
      roofPart.setReducedMotion(reducedMotion);
      celebration = createCelebrationPart(building, particles, facade.signPosition.clone());
      celebration.setReducedMotion(reducedMotion);
      // Far_Lightning flashes low on the horizon behind the building; the Moon_Bat crosses the live moon.
      const sky = facade.bounds;
      lightning.setSky({
        moon: backdrop.moonPosition,
        horizon: new THREE.Vector3((sky.min.x + sky.max.x) / 2, 1.2, HORIZON_Z + 1),
        horizonWidth: sky.max.x - sky.min.x + 24,
      });
      // Ground_Fog drifts behind the building on the ground (the foot of the plinth), so it never covers a
      // Room, label or the Sign.
      fog = createFogPart(building, {
        minX: sky.min.x,
        maxX: sky.max.x,
        groundY: -PLINTH_HEIGHT,
        z: -2.6,
        front: { z: mansion.bayFront(0, mansion.layout.centreX) + FOG_FRONT_OFFSET, minX: sky.min.x - 2, maxX: sky.max.x + 2 },
      });
      fog.setHaunt(hauntK);
      fog.setReducedMotion(reducedMotion);
      for (const guest of level.guests) {
        const part = createGuestPart(building, guest.id);
        part.setReducedMotion(reducedMotion);
        guestParts.set(guest.id, part);
      }
      // The Loop_Ring sits just behind the door plates, in front of the arches.
      loopRing = createLoopRingPart(building, LOOP_RING_Z);
      loopRing.setReducedMotion(reducedMotion);
    },
    update(state: SceneState): void {
      const firstRender = prevScene === null;
      // The haunting: ease the sky and lamps, open or close the eyes, and queue the lamp return.
      if (state.haunted.endTick > lastEndTick) {
        lastEndTick = state.haunted.endTick;
        if (!reducedMotion) {
          for (const g of guestParts.values()) g.sigh();
          roomOrder.forEach((id, i) => lampReturns.set(id, clock.elapsedTime + lampReturnDelay(i)));
        }
      }
      setHauntTarget(state.haunted.active);
      // While the Finale runs it owns the figure (he rises, tips his hat and sinks on its schedule).
      if (finaleState === 'running') {
        // no-op
      } else if (state.haunted.active) shadow?.rise();
      else shadow?.sink();
      if (state.haunted.startTick > lastStartTick) {
        lastStartTick = state.haunted.startTick;
        lightning.storm();
      }
      loopIndex = new Map(state.haunted.active ? state.haunted.loopRoomIds.map((id, i) => [id, i]) : []);
      // The Loop_Ring joins the Loop_Rooms while haunted; their Neon_Outlines turn off unless selected.
      for (const [id, part] of roomParts) part.setNeonSuppressed(loopIndex.has(id));
      const ringKey = state.haunted.active ? state.haunted.loopRoomIds.join(',') : '';
      if (ringKey !== shownRingKey) {
        shownRingKey = ringKey;
        const points = state.haunted.loopRoomIds
          .map((id) => roomPositions.get(id))
          .filter((p): p is THREE.Vector3 => p !== undefined);
        if (ringKey !== '' && points.length > 0) loopRing?.show(points);
        else loopRing?.hide();
      }
      yard?.setHaunt(state.haunted.active ? 1 : 0, [...loopIndex.keys()]);
      if (state.easterEggFlickerTick > lastEggTick) {
        lastEggTick = state.easterEggFlickerTick;
        if (!reducedMotion) eggElapsed = 0;
      }
      const lit = new Map<string, boolean>();
      for (const r of state.rooms) {
        lit.set(r.roomId, r.lit && r.value > 0);
        const part = roomParts.get(r.roomId);
        part?.update(r);
        // A Room that sums a range widens to its span; any other Cell text brings it back to one Slot.
        const wide = wideRooms.get(r.roomId);
        if (part && wide) part.setWidthSlots(r.seats > 0 ? wide.span : 1);
      }
      // Diff corridors[] against the tracked parts: create on appear, dispose on disappear.
      const wanted = new Set<string>();
      for (const c of state.corridors) {
        // A self-edge (=B2 in B2) has no Ribbon: it is a loop of one Room.
        if (c.fromRoomId === c.toRoomId) continue;
        const key = `${c.fromRoomId}->${c.toRoomId}`;
        wanted.add(key);
        if (corridorParts.has(key)) continue;
        const from = roomPositions.get(c.fromRoomId);
        const to = roomPositions.get(c.toRoomId);
        if (!from || !to) continue;
        const part = createCorridorPart(building, from, to, facade ?? undefined);
        part.grow(reducedMotion);
        corridorParts.set(key, part);
      }
      for (const [key, part] of corridorParts) {
        if (wanted.has(key)) continue;
        part.dispose();
        corridorParts.delete(key);
      }
      // The Draft preview: a faint outline and faded plate value on its Room, dashed preview Light_Paths.
      const preview = state.guide.preview;
      for (const [id, part] of roomParts) part.setPreview(preview && preview.roomId === id ? preview.value : null);
      const previewWanted = new Set<string>();
      for (const c of preview?.corridors ?? []) {
        const key = `${c.fromRoomId}->${c.toRoomId}`;
        previewWanted.add(key);
        if (previewParts.has(key)) continue;
        const from = roomPositions.get(c.fromRoomId);
        const to = roomPositions.get(c.toRoomId);
        if (!from || !to) continue;
        previewParts.set(key, createCorridorPart(building, from, to, facade ?? undefined, { preview: true }));
      }
      for (const [key, part] of previewParts) {
        if (previewWanted.has(key)) continue;
        part.dispose();
        previewParts.delete(key);
      }
      // Juice: answer what changed since the last state (bounce, lamp pop and sparkles, cheer, shrug).
      const answer = (action: JuiceAction): void => {
        if (action.kind === 'bounce') roomParts.get(action.roomId)?.bounce();
        else if (action.kind === 'popLamp') {
          roomParts.get(action.roomId)?.popLamp();
          const at = roomPositions.get(action.roomId);
          if (at) particles.emit('sparkle', { x: at.x, y: at.y, z: at.z + 1.2 }, 24);
        } else if (action.kind === 'cheer') guestParts.get(action.guestId)?.cheer();
        else guestParts.get(action.guestId)?.shrug();
      };
      if (!reducedMotion) for (const action of diffJuice(prevScene, state)) answer(action);
      prevScene = state;
      // Sleepy_Eyes: unlit Slots that hold no Guest, with pupils toward the selected Cell.
      sleepyCells = sleepyEyeCells(
        eyeSlots,
        new Set([...lit].filter(([, on]) => on).map(([id]) => id)),
        new Set(state.guests.map((g) => g.roomId)),
      );
      const looked = slotPositions.get(state.selectedCell);
      if (looked) eyes?.lookAt(looked.x, looked.y);
      if (state.selectedCell !== highlightedCell) {
        if (highlightedCell !== null) slotParts.get(highlightedCell)?.setHighlight(false);
        slotParts.get(state.selectedCell)?.setHighlight(true);
        highlightedCell = state.selectedCell;
      }
      for (const g of state.guests) {
        const part = guestParts.get(g.guestId);
        const room = roomParts.get(g.roomId);
        const base = roomPositions.get(g.roomId);
        if (!part || !base) continue;
        // A seated Guest stands at its Seat in the widened Room; otherwise at the Room centre.
        const pos = g.seat >= 0 && room ? room.seatPosition(g.seat) : base;
        // A Guest that changes Room glides along the Ribbon between the two Rooms (either direction).
        const prevRoom = guestRoomIds.get(g.guestId);
        if (prevRoom !== undefined && prevRoom !== g.roomId && !reducedMotion) {
          const ribbon = corridorParts.get(`${prevRoom}->${g.roomId}`) ?? corridorParts.get(`${g.roomId}->${prevRoom}`);
          if (ribbon) {
            const reverse = !corridorParts.has(`${prevRoom}->${g.roomId}`);
            const path = reverse ? new THREE.CatmullRomCurve3(ribbon.curve.getPoints(8).reverse()) : ribbon.curve;
            part.moveAlong(path, GLIDE_MAX_SECONDS);
            options.onGlideStart?.();
          }
        }
        guestRoomIds.set(g.guestId, g.roomId);
        // Every Guest is always shown: drowsy in an unlit Room, awake (already standing there) once lit.
        part.update({
          visible: true,
          lit: lit.get(g.roomId) === true,
          trait: g.trait,
          position: pos,
          lookAt: slotPositions.get(state.selectedCell) ?? null,
          wish: g.wish,
        });
        // Ghosts of Loop_Rooms are frightened and run the loop (or spin in place for one Room).
        const scared = state.haunted.active && loopIndex.has(g.roomId);
        const loopKey = scared ? `${g.roomId}|${state.haunted.loopRoomIds.join(',')}` : '';
        if (scared) {
          part.setMood('frightened');
          const ring = loopRing?.curve ?? null;
          if (guestLoops.get(g.guestId) !== loopKey && ring) {
            part.stopLoop();
            // Guests of Loop_Rooms ride the Loop_Ring, spread round it by their Room's place in the cycle.
            const ids = state.haunted.loopRoomIds;
            const phase = Math.max(0, ids.indexOf(g.roomId)) / Math.max(1, ids.length);
            part.runLoop(ring, phase);
            guestLoops.set(g.guestId, loopKey);
          }
        } else if (guestLoops.has(g.guestId) || part.mood === 'frightened') {
          part.stopLoop();
          part.setMood(lit.get(g.roomId) === true ? 'calm' : 'drowsy');
          guestLoops.delete(g.guestId);
        }
      }
      // The ghost's line (a Failure_Line or a Tutorial step) replaces its Wish for SAY_SECONDS.
      const say = state.guide.say;
      if (say && say.tick !== lastSayTick) {
        lastSayTick = say.tick;
        if (saying) guestParts.get(saying.guestId)?.setSay(null);
        guestParts.get(say.guestId)?.setSay(say.text);
        saying = { guestId: say.guestId, until: clock.elapsedTime + SAY_SECONDS };
      } else if (!say && saying) {
        guestParts.get(saying.guestId)?.setSay(null);
        saying = null;
      }
      // The Coach_Mark: a soft cyan ring in front of the Tutorial's Slot.
      const coachPart = state.guide.coachCell ? slotParts.get(state.guide.coachCell) : undefined;
      if (coachPart && !coachPart.hidden) {
        coachRing ??= createCoachRing(scene);
        coachPart.hit.updateWorldMatrix(true, false);
        const box = new THREE.Box3().setFromObject(coachPart.hit);
        const size = box.getSize(new THREE.Vector3());
        coachRing.position.copy(box.getCenter(new THREE.Vector3())).add(new THREE.Vector3(0, 0, 0.15));
        coachRing.scale.set(size.x * 1.25, size.y * 1.25, 1);
        coachRing.visible = true;
      } else if (coachRing) {
        coachRing.visible = false;
      }
      // The Finale: starts once when finale.active turns true; a first render that is already solved
      // (debug solved=1) shows the open room at once and plays nothing.
      if (thirteenth && state.finale.active && finaleState === 'idle') {
        finaleGuestIds = state.guests.map((g) => g.guestId);
        if (firstRender) {
          showFinaleOpen();
          finaleLiftElapsed = Number.POSITIVE_INFINITY;
        } else if (reducedMotion) {
          // Reduced motion: the open room, the Guests at it and a steady brightening at once, no camera
          // move, and the same 5 s wait before the End_Card (play-test 16, item 3).
          showFinaleOpen();
          shadow?.sink();
          celebration?.start(() => {}, { big: true });
          finaleState = 'running';
          finaleTimeline = { elapsed: 0, last: -1, still: true };
          finaleLiftElapsed = 0;
        } else {
          finaleState = 'running';
          finaleTimeline = { elapsed: 0, last: -1, still: false };
          finaleLiftElapsed = 0;
        }
      } else if (!state.finale.active && finaleState !== 'idle') {
        endFinale();
      }
    },
    setReducedMotion(on: boolean): void {
      reducedMotion = on;
      if (on) {
        // End states at once: haunt fully in or out, no lamp queue.
        hauntK = hauntActive ? 1 : 0;
        hauntElapsed = SKY_SECONDS;
        lampReturns.clear();
      }
      eyes?.setReducedMotion(on);
      fog?.setReducedMotion(on);
      lanterns?.setReducedMotion(on);
      loopRing?.setReducedMotion(on);
      shadow?.setReducedMotion(on);
      for (const p of roomParts.values()) p.setReducedMotion(on);
      for (const p of guestParts.values()) p.setReducedMotion(on);
      if (on) guestLoops.clear();
      signPart?.setReducedMotion(on);
      roofPart?.setReducedMotion(on);
      facade?.setReducedMotion(on);
      backdrop.setReducedMotion(on);
      particles.setReducedMotion(on);
      celebration?.setReducedMotion(on);
      // Reduced motion switched on mid-Finale: jump to the end state but keep the 5 s wait for the End_Card.
      if (on && finaleState === 'running' && finaleTimeline && !finaleTimeline.still) {
        shadow?.sink();
        thirteenth?.open();
        flyGuests(0);
        finaleTimeline.still = true;
      }
    },
    celebrate(cb: () => void): void {
      if (finaleState === 'running') {
        finaleDone = cb;
        return;
      }
      if (finaleState === 'open') {
        cb();
        return;
      }
      if (!celebration) {
        cb();
        return;
      }
      // The Level's own moment plays with the confetti and ends before the card (MOMENT_SECONDS).
      const moment = levelMoment;
      if (moment?.kind === 'batsCircle') {
        const at = moment.roomIds.map((id) => roomPositions.get(id)).filter((p): p is THREE.Vector3 => p !== undefined);
        if (at.length > 0) {
          const xs = at.map((p) => p.x);
          const ys = at.map((p) => p.y);
          const zs = at.map((p) => p.z);
          const centre = { x: xs.reduce((a, b) => a + b, 0) / xs.length, y: 0, z: Math.max(...zs) };
          const circle = { centre, radius: SLOT_PITCH_X * 0.75, bottom: Math.min(...ys), top: Math.max(...ys) + SLOT_INNER_HEIGHT / 2 };
          celebration.start(cb, { circle });
          return;
        }
      }
      celebration.start(cb);
      if (reducedMotion) return;
      if (moment?.kind === 'guestBow') guestParts.get(moment.guestId)?.bow();
      else if (moment?.kind === 'shadowTipHat') shadow?.curtainCall();
    },
    whenGuestsSettled(cb: () => void): void {
      const parts = [...guestParts.values()];
      let pending = parts.length;
      if (pending === 0) {
        cb();
        return;
      }
      for (const p of parts) {
        p.whenSettled(() => {
          pending -= 1;
          if (pending === 0) cb();
        });
      }
    },
    onSlotHover(cb: (address: string | null) => void): void {
      pointerCallbacks.hover = cb;
      ensurePointer();
    },
    shrugAt(cell: string): void {
      if (reducedMotion) return;
      const roomId = roomIdByCell.get(cell);
      const here = [...guestRoomIds].find(([, r]) => r === roomId)?.[0];
      const id = here ?? guestParts.keys().next().value;
      if (id !== undefined) guestParts.get(id)?.shrug();
    },
    onSlotClick(cb: (cell: string) => void): void {
      pointerCallbacks.click = cb;
      ensurePointer();
    },
    onSlotDrag(cb: (from: string, to: string) => void): void {
      pointerCallbacks.drag = cb;
      ensurePointer();
    },
    slotScreenRect(cell: string): { x: number; y: number; width: number; height: number } | null {
      const part = slotParts.get(cell);
      if (!part || part.hidden) return null;
      // The hit plane covers the open front of the arch; project its world box corners with the live camera.
      part.hit.updateWorldMatrix(true, false);
      const box = new THREE.Box3().setFromObject(part.hit);
      const size = renderer.domElement.getBoundingClientRect();
      const w = size.width || panelSize.width;
      const h = size.height || panelSize.height;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const cx of [box.min.x, box.max.x])
        for (const cy of [box.min.y, box.max.y])
          for (const cz of [box.min.z, box.max.z]) {
            const ndc = new THREE.Vector3(cx, cy, cz).project(camera);
            const x = ((ndc.x + 1) / 2) * w;
            const y = ((1 - ndc.y) / 2) * h;
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
          }
      if (!Number.isFinite(minX)) return null;
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    },
    setModels(library: ModelLibrary): void {
      models = library;
      // Place everything again from the library: furniture in every Slot, then the Lanterns and the Yard.
      for (const part of slotParts.values()) part.furnish(library);
      placeDressing?.();
    },
    get models(): ModelLibrary | null {
      return models;
    },
    dispose(): void {
      running = false;
      cancelAnimationFrame(frame);
      slotHover?.dispose();
      slotHover = null;
      disposeParts();
      branches.dispose();
      lightning.dispose();
      particles.dispose();
      composer.dispose();
      backdrop.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
