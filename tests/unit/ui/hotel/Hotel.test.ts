import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cameraPositionFor } from '../../../../src/ui/hotel/Hotel';
import { BASE_ANGLES } from '../../../../src/ui/hotel/camera';
import { MAX_VIGNETTE, VignetteShader } from '../../../../src/ui/hotel/vignette';
import { BLOOM_RADIUS, BLOOM_STRENGTH, BLOOM_THRESHOLD, MOON_SCREEN, moonWorldPosition } from '../../../../src/ui/hotel/Hotel';
import source from '../../../../src/ui/layout/Layout.ts?raw';
import lanternsSource from '../../../../src/ui/hotel/parts/lanterns.ts?raw';
import hotelSource from '../../../../src/ui/hotel/Hotel.ts?raw';
import { allSlots } from '../../../../src/ui/hotel/slots';
import level1Text from '../../../../levels/level-1.json?raw';
import sandboxText from '../../../../levels/sandbox.json?raw';
import { LANTERN_LIGHT_COUNT, MAX_POINT_LIGHTS, pointLightPlan } from '../../../../src/ui/hotel/lights';

describe('Hotel Slots (Charm 7.1, 7.3)', () => {
  // The Hotel needs WebGL, so the layout is checked through the pure slot list it is built from and
  // through its source: one part per Slot, taken from the Level's Grid and not from the Rooms.
  it('has one Slot per Grid Cell: 9 for a 3 by 3 Level and 36 for the sandbox', () => {
    const level1 = JSON.parse(level1Text) as { grid: { columns: number; rows: number } };
    const sandbox = JSON.parse(sandboxText) as { grid: { columns: number; rows: number } };
    expect(allSlots(level1.grid)).toHaveLength(9);
    expect(allSlots(sandbox.grid)).toHaveLength(36);
  });

  it('builds a Room part or an Empty_Slot part for every Slot of the Grid, plus axis labels', () => {
    expect(hotelSource).toContain('allSlots(level.grid)');
    expect(hotelSource).toContain('empty: true');
    expect(hotelSource).toContain('createAxesPart');
  });
});

describe('Hotel camera and palette', () => {
  it('places the camera 10 degrees to the side and 5 degrees below the target by default (Mansion 4.5)', () => {
    // Changed in Mansion task 2: the Spec 2 camera stood 8 degrees above, front-on.
    const target = new THREE.Vector3(2, 2, 0);
    const pos = cameraPositionFor(target);
    const d = pos.clone().sub(target);
    const elevation = (Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI;
    expect(BASE_ANGLES).toEqual({ azimuthDeg: 10, elevationDeg: -5 });
    expect(elevation).toBeCloseTo(-5, 6);
    expect((Math.atan2(d.x, d.z) * 180) / Math.PI).toBeCloseTo(10, 6);
  });

  it('is deterministic: same inputs give the same position', () => {
    const t = new THREE.Vector3(1, 1, 1);
    expect(cameraPositionFor(t).equals(cameraPositionFor(t))).toBe(true);
  });

  it('has a light vignette with no grain (Charm 9.10, 9.11)', () => {
    expect(VignetteShader.uniforms.vignetteStrength.value).toBe(MAX_VIGNETTE);
    expect(MAX_VIGNETTE).toBeLessThanOrEqual(0.25);
    expect(VignetteShader.fragmentShader).toContain('vignetteStrength');
    expect(VignetteShader.fragmentShader).not.toContain('grain');
    expect(VignetteShader.fragmentShader).not.toContain('hash');
    expect('time' in VignetteShader.uniforms).toBe(false);
  });

  it('keeps bloom gentle: strength 0.4, radius 0.5, threshold 0.98 (Mansion 4.4; was 0.3 before Mansion task 3)', () => {
    expect(BLOOM_STRENGTH).toBe(0.4);
    expect(BLOOM_STRENGTH).toBeLessThanOrEqual(0.45);
    expect(BLOOM_RADIUS).toBe(0.5);
    // Raised from 0.85 in the visual review: ghosts and speech bubbles stay under the threshold.
    expect(BLOOM_THRESHOLD).toBe(0.98);
    expect(BLOOM_THRESHOLD).toBeGreaterThanOrEqual(0.8);
  });

  it('places the moon in the upper right of the view, on the requested plane', () => {
    const camera = new THREE.PerspectiveCamera(30, 896 / 720, 0.1, 200);
    camera.position.set(2, 4, 40);
    camera.lookAt(2, 2, 0);
    camera.updateMatrixWorld(true);
    const p = moonWorldPosition(camera, MOON_SCREEN.x, MOON_SCREEN.y, -9.5);
    expect(p.z).toBeCloseTo(-9.5, 5);
    const ndc = p.clone().project(camera);
    expect(ndc.x).toBeCloseTo(MOON_SCREEN.x, 5);
    expect(ndc.y).toBeCloseTo(MOON_SCREEN.y, 5);
    expect(MOON_SCREEN.x).toBeGreaterThan(0.5);
    expect(MOON_SCREEN.y).toBeGreaterThan(0.5);
  });
});

describe('Layout frame', () => {

  it('has no CSS blur bands (Charm 9.13)', () => {
    expect(source).not.toContain('blur');
  });

  it('paints the frame and letterbox with a Palette colour, not black or midnight blue (Charm 9.13)', () => {
    expect(source).toContain('PALETTE.nightHorizon');
    expect(source).not.toContain('#000;');
    expect(source).not.toContain('#101923');
  });
});

describe('Hotel Level 3 solve (Charm 20.8, 20.9)', () => {
  it('widens a Room from SceneState seats and hides the Empty_Slots it covers', () => {
    expect(hotelSource).toContain('setWidthSlots(r.seats > 0 ? wide.span : 1)');
    expect(hotelSource).toContain('setHidden(');
    expect(hotelSource).toContain('emptyPartsByCell');
  });

  it('sends a seated Guest to its Seat and glides it along the Ribbon', () => {
    expect(hotelSource).toContain('g.seat >= 0');
    expect(hotelSource).toContain('seatPosition(g.seat)');
    expect(hotelSource).toContain('part.moveAlong(');
  });

  it('does not hit-test hidden Empty_Slots', () => {
    expect(hotelSource).toContain('.filter((p) => !p.hidden)');
  });
});


describe('Hotel haunting (Haunting 3.1, 3.2, 3.8, 3.9, 3.11, 6)', () => {
  it('eases the haunt strength with hauntMix and applies it to the sky, facade, sign and light string', () => {
    expect(hotelSource).toContain('hauntMix(hauntElapsed, hauntDir)');
    expect(hotelSource).toContain('backdrop.setHaunt(k)');
    expect(hotelSource).toContain('facade?.setHaunt(k)');
    expect(hotelSource).toContain('signPart?.setHaunt(k)');
    expect(hotelSource).toContain('roofPart?.setHaunt(k)');
  });

  it('turns the haunt on and off from haunted.active', () => {
    expect(hotelSource).toContain('setHauntTarget(state.haunted.active)');
  });

  it('opens Red_Eyes in every window while haunted and closes them after', () => {
    expect(hotelSource).toContain("part.hidden ? 'off' : 'red'");
    expect(hotelSource).toContain("eyes.setMode(cell, !part.hidden && sleepyCells.has(cell) ? 'sleepy' : 'off')");
  });

  it('shows the haunted end state at once under reduced motion', () => {
    expect(hotelSource).toContain('hauntK = active ? 1 : 0');
    expect(hotelSource).toContain('if (!reducedMotion) {\n          for (const g of guestParts.values()) g.sigh();\n          roomOrder.forEach');
  });

  it('brings the lamps back one by one with lampReturnDelay, a pop and sparkles', () => {
    expect(hotelSource).toContain('lampReturnDelay(i)');
    expect(hotelSource).toContain('part.popLamp()');
    expect(hotelSource).toContain("particles.emit('sparkle'");
  });

  it('overrides lamps through the Room part, never through cell values', () => {
    expect(hotelSource).toContain('part.setHaunted(');
    expect(hotelSource).not.toContain('evaluate(');
  });
});

describe('Hotel frightened ghosts and the calm return (Haunting 3.3, 3.4, 3.7, 3.11, 6.2, 6.3)', () => {
  it('flickers the wall light of Loop_Rooms with loopFlicker and never under reduced motion', () => {
    expect(hotelSource).toContain('loopFlicker(now, loopAt)');
    expect(hotelSource).toContain('hauntActive && !reducedMotion && loopAt !== undefined');
  });

  it('makes the ghosts of Loop_Rooms frightened and has them ride the Loop_Ring', () => {
    expect(hotelSource).toContain("part.setMood('frightened')");
    expect(hotelSource).toContain('part.runLoop(ring, phase)');
    expect(hotelSource).toContain('part.stopLoop()');
  });

  it('shows the Loop_Ring through the Loop_Rooms while haunted and hides (fades) it when the haunt ends', () => {
    expect(hotelSource).toContain("const ringKey = state.haunted.active ? state.haunted.loopRoomIds.join(',') : ''");
    expect(hotelSource).toContain("if (ringKey !== '' && points.length > 0) loopRing?.show(points);");
    expect(hotelSource).toContain('else loopRing?.hide();');
    expect(hotelSource).toContain('loopRing?.tick(dt)');
    expect(hotelSource).toContain('loopRing?.setReducedMotion(on)');
  });

  it('turns Loop_Room Neon_Outlines off while haunted (the selected one stays, see the Room part)', () => {
    expect(hotelSource).toContain('part.setNeonSuppressed(loopIndex.has(id))');
  });

  it('draws each Light_Path along the Mansion frame (rails and bay fronts)', () => {
    expect(hotelSource).toContain('createCorridorPart(building, from, to, facade ?? undefined)');
  });

  it('brings lamps back in Slot order, one every lampReturnDelay, and sighs on every Guest', () => {
    expect(hotelSource).toContain('roomOrder.forEach((id, i) => lampReturns.set(id, clock.elapsedTime + lampReturnDelay(i)))');
    expect(hotelSource).toContain('for (const g of guestParts.values()) g.sigh()');
  });

  it('draws no Ribbon for a self-edge', () => {
    expect(hotelSource).toContain('if (c.fromRoomId === c.toRoomId) continue;');
  });
});

describe('Hotel Shadow_Figure, Storm and shake (Haunting 3.5, 3.6, 3.9, 3.10, 6.1, 6.3, 6.4)', () => {
  it('raises the figure while haunted and sinks it when the haunting ends', () => {
    expect(hotelSource).toContain('createShadowPart(building');
    expect(hotelSource).toContain('if (state.haunted.active) shadow?.rise();');
    expect(hotelSource).toContain('else shadow?.sink();');
  });

  it('runs the Storm when startTick rises, once per haunting', () => {
    expect(hotelSource).toContain('state.haunted.startTick > lastStartTick');
    expect(hotelSource).toContain('lightning.storm()');
  });

  it('shakes the camera from the Storm with stormShake, never under reduced motion', () => {
    expect(hotelSource).toContain('stormShake(lightning.stormElapsed)');
    expect(hotelSource).toContain('!reducedMotion && lightning.stormElapsed >= 0');
  });

  it('passes reduced motion to the figure so it shows the end state at once', () => {
    expect(hotelSource).toContain('shadow?.setReducedMotion(on)');
    expect(hotelSource).toContain('shadow.setReducedMotion(reducedMotion)');
  });

  it('ticks and disposes the figure with the other parts', () => {
    expect(hotelSource).toContain('shadow?.tick(dt)');
    expect(hotelSource).toContain('shadow?.dispose()');
  });
});

describe('Hotel Finale (Haunting 9.7, 9.11, 10.1 to 10.4, 10.8, 10.9)', () => {
  it('builds the Thirteenth_Room only for a Level with a finale, in the central Dormer with no head room', () => {
    expect(hotelSource).toContain('if (level.finale !== undefined) {');
    expect(hotelSource).toContain('thirteenth = createThirteenthPart(building, {\n          base: facade.dormer.centre.clone(),');
    expect(hotelSource).toContain('finale: level.finale !== undefined');
    // Changed in Mansion task 2: the Spec 3 fit added THIRTEENTH_HEIGHT of head room above the Sign.
    expect(hotelSource).not.toContain('THIRTEENTH_HEIGHT');
  });

  it('starts the Finale once when finale.active turns true, from the idle state only', () => {
    expect(hotelSource).toContain("thirteenth && state.finale.active && finaleState === 'idle'");
    expect(hotelSource).toContain("finaleState = 'running'");
  });

  it('runs the steps from the timeline in order: unfold, bats and big Confetti, figure, fly, hat, sink, done', () => {
    expect(hotelSource).toContain('finaleStepsDue(from, finaleTimeline.elapsed)');
    expect(hotelSource).toContain('thirteenth?.unfold(finaleTimeline.elapsed)');
    expect(hotelSource).toContain("celebration?.start(() => {}, { big: true })");
    expect(hotelSource).toContain('shadow?.rise()');
    expect(hotelSource).toContain('flyGuests(FLY_SECONDS)');
    expect(hotelSource).toContain('shadow?.tipHat()');
    expect(hotelSource).toContain('shadow?.sink()');
    expect(hotelSource).toContain("step === 'done') completeFinale()");
  });

  it('flies every Guest up to its own spot at the room', () => {
    expect(hotelSource).toContain('guestParts.get(id)?.flyTo(thirteenth!.guestAnchor(i, finaleGuestIds.length), seconds)');
    expect(hotelSource).toContain('finaleGuestIds = state.guests.map((g) => g.guestId)');
  });

  it('lets the Finale own the figure while it runs, so a re-render cannot sink him mid-tip', () => {
    expect(hotelSource).toContain("if (finaleState === 'running') {");
  });

  it('waits for the Finale before the card callback and runs it at once once the room is open', () => {
    expect(hotelSource).toContain("if (finaleState === 'running') {\n        finaleDone = cb;");
    expect(hotelSource).toContain("if (finaleState === 'open') {\n        cb();");
    expect(hotelSource).toContain('const cb = finaleDone;');
  });

  it('shows the open room at once, with no replay, on a first render that is already solved', () => {
    expect(hotelSource).toContain('const firstRender = prevScene === null;');
    expect(hotelSource).toContain('if (firstRender) {\n          showFinaleOpen();');
  });

  it('under reduced motion shows the end state at once: room open, Guests placed, steady glow, no flight', () => {
    expect(hotelSource).toContain('} else if (reducedMotion) {');
    expect(hotelSource).toContain('flyGuests(0)');
    expect(hotelSource).toContain("if (on && finaleState === 'running' && finaleTimeline && !finaleTimeline.still) {");
    // Play-test 16, item 3: reduced motion keeps the same 5 s wait before the End_Card, with no camera move.
    expect(hotelSource).toContain("finaleTimeline = { elapsed: 0, last: -1, still: true };");
    expect(hotelSource).toContain("if (still && step !== 'done') continue;");
    expect(hotelSource).toContain('cameraLift(finaleLiftElapsed, reducedMotion)');
  });

  it('puts the room away again when the Finale is no longer active, and on every Level load', () => {
    expect(hotelSource).toContain("else if (!state.finale.active && finaleState !== 'idle') {\n        endFinale();");
    expect(hotelSource).toContain('thirteenth?.close()');
    expect(hotelSource).toContain('thirteenth?.dispose()');
    expect(hotelSource).toContain('p.stopFly()');
  });
});

describe('Hotel calm mood (Haunting 13.1 to 13.7, 13.9)', () => {
  it('uses Far_Lightning and the Moon_Bat, with the moon as the bat path and no shooting star', () => {
    expect(hotelSource).toContain('lightning.setSky(');
    expect(hotelSource).toContain('moon: backdrop.moonPosition');
    expect(hotelSource).not.toContain('setSkyPath');
    expect(hotelSource).toContain('lightning.farBrightening');
  });

  it('gives Sleepy_Eyes only to unlit Slots without a Guest, looking at the selected Cell', () => {
    expect(hotelSource).toContain('sleepyEyeCells(');
    expect(hotelSource).toContain("sleepyCells.has(cell) ? 'sleepy' : 'off'");
    expect(hotelSource).toContain('eyes?.lookAt(looked.x, looked.y)');
  });

  it('adds Ground_Fog behind the building, tinted by the haunt and still under reduced motion', () => {
    expect(hotelSource).toContain('createFogPart(building');
    expect(hotelSource).toContain('fog?.setHaunt(k)');
    expect(hotelSource).toContain('fog?.setReducedMotion(on)');
    expect(hotelSource).toContain('fog?.tick(dt)');
    expect(hotelSource).toContain('fog?.dispose()');
  });
});

describe('Hotel lights (Mansion 4.1, 4.2, 4.3)', () => {
  const levels = import.meta.glob('../../../../levels/*.json', { eager: true, import: 'default' }) as Record<
    string,
    { grid: { columns: number; rows: number }; rooms: unknown[] }
  >;

  it('plans one point light per Room in a 3 by 3 Level plus three Lantern lights, at most 12', () => {
    expect(MAX_POINT_LIGHTS).toBe(12);
    expect(LANTERN_LIGHT_COUNT).toBe(3);
    for (const [file, level] of Object.entries(levels)) {
      const plan = pointLightPlan(level.grid, level.rooms.length);
      expect(plan.total, file).toBeLessThanOrEqual(MAX_POINT_LIGHTS);
      if (level.grid.columns * level.grid.rows <= 9) {
        expect(plan.roomLights, file).toBe(true);
        expect(plan.roomLightCount, file).toBe(level.rooms.length);
      }
    }
    expect(pointLightPlan({ columns: 3, rows: 3 }, 9).total).toBe(12);
  });

  it('gives Sandbox Rooms no point light (emissive glow only)', () => {
    const sandbox = JSON.parse(sandboxText) as { grid: { columns: number; rows: number }; rooms: unknown[] };
    const plan = pointLightPlan(sandbox.grid, sandbox.rooms.length);
    expect(plan.roomLights).toBe(false);
    expect(plan.roomLightCount).toBe(0);
    expect(plan.total).toBe(LANTERN_LIGHT_COUNT);
  });

  it('creates point lights only while loading a Level, never on update or haunting', () => {
    const update = hotelSource.slice(hotelSource.indexOf('    update(state: SceneState): void {'));
    const beforeUpdate = hotelSource.slice(0, hotelSource.indexOf('    update(state: SceneState): void {'));
    expect(update).not.toContain('new THREE.PointLight');
    // Mansion task 4: the entrance Lantern lights moved into the Lanterns part, which the Hotel builds only
    // in loadLevel (and again on setModels, which disposes the old part first, so the count stays the same).
    const load = beforeUpdate.slice(beforeUpdate.indexOf('loadLevel(level: LevelSchema)'));
    expect(load).toContain('createLanternsPart(building, mansion.lanternSpots.slice(1), models)');
    expect(lanternsSource).toContain('new THREE.PointLight(PALETTE.amber, LANTERN_LIGHT_INTENSITY');
    expect(hotelSource).toContain('pointLight: lightPlan.roomLights');
    // The haunt only scales intensities.
    const haunt = hotelSource.slice(hotelSource.indexOf('function applyHaunt'), hotelSource.indexOf('const setHauntTarget'));
    expect(haunt).toContain('lanterns?.setHaunt(k)');
    expect(lanternsSource).toContain('l.intensity = LANTERN_LIGHT_INTENSITY * on * factor');
    expect(haunt).not.toContain('new THREE');
  });

  it('uses a hemisphere ambient, one shadow-casting moon light and a rim light without shadow', () => {
    expect(hotelSource).toContain('new THREE.HemisphereLight(HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY)');
    expect(hotelSource).not.toContain('new THREE.AmbientLight');
    expect(hotelSource).toContain('new THREE.DirectionalLight(PALETTE.rimBlue, RIM_LIGHT_INTENSITY)');
    expect(hotelSource).toContain('rim.castShadow = false');
    expect(hotelSource.match(/castShadow = true/g)).toHaveLength(1);
  });
});
