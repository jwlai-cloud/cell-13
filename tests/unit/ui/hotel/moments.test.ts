// Level moments (handover 18): Level 3 the porter drops the suitcase and bows, Level 6 bats circle the
// tower, Level 7 the Auditor's shadow peeks up, tips his hat and sinks. Each is over in under two seconds.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BOW_LEAN,
  CALL_PEAK,
  MOMENT_SECONDS,
  batOrbit,
  bowPose,
  curtainCallPose,
} from '../../../../src/ui/hotel/moments';
import { BOW_CASE_FLOOR_Y, createGuestPart } from '../../../../src/ui/hotel/parts/guest';
import { createShadowPart } from '../../../../src/ui/hotel/parts/shadow';
import { CELEBRATION_BATS, PULSE_SECONDS, createCelebrationPart } from '../../../../src/ui/hotel/parts/celebration';
import { createParticlePool } from '../../../../src/ui/hotel/parts/particles';
import { loadLevelFromJson } from '../../../../src/level/validate';
import hotelSource from '../../../../src/ui/hotel/Hotel.ts?raw';
import level3Text from '../../../../levels/level-3.json?raw';
import level6Text from '../../../../levels/level-6.json?raw';
import level7Text from '../../../../levels/level-7.json?raw';

describe('moment timing', () => {
  it('ends every moment under two seconds and before the Complete_Card (the window pulse)', () => {
    expect(MOMENT_SECONDS).toBeLessThan(2);
    expect(MOMENT_SECONDS).toBeLessThanOrEqual(PULSE_SECONDS);
  });

  it('bowPose drops the case first, then bows forward and stands up again', () => {
    expect(bowPose(0)).toEqual({ drop: 0, lean: 0 });
    expect(bowPose(0.3).drop).toBe(1);
    expect(bowPose(0.3).lean).toBe(0);
    expect(bowPose(0.975).lean).toBeCloseTo(BOW_LEAN, 2);
    expect(bowPose(MOMENT_SECONDS)).toEqual({ drop: 1, lean: 0 });
  });

  it('batOrbit spreads the bats round and up the tower, and hides them at the end', () => {
    const n = CELEBRATION_BATS;
    const start = Array.from({ length: n }, (_, i) => batOrbit(i, n, 0));
    expect(start.map((o) => o.height)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(new Set(start.map((o) => o.angle.toFixed(3))).size).toBe(n);
    expect(start.every((o) => o.visible)).toBe(true);
    expect(batOrbit(0, n, MOMENT_SECONDS).visible).toBe(false);
    expect(batOrbit(0, n, 1).angle).toBeGreaterThan(batOrbit(0, n, 0.5).angle);
  });

  it('curtainCallPose peeks up, tips the hat while up and is gone by the end', () => {
    expect(curtainCallPose(0)).toEqual({ amount: 0, hat: 0 });
    const mid = curtainCallPose(0.9);
    expect(mid.amount).toBeCloseTo(CALL_PEAK, 5);
    expect(mid.hat).toBeCloseTo(1, 5);
    expect(curtainCallPose(MOMENT_SECONDS)).toEqual({ amount: 0, hat: 0 });
  });
});

describe('the Level files name their moments', () => {
  it('Level 3 bows the porter, Level 6 circles the tower, Level 7 tips the hat', () => {
    const l3 = loadLevelFromJson(level3Text);
    const l6 = loadLevelFromJson(level6Text);
    const l7 = loadLevelFromJson(level7Text);
    if (!l3.ok || !l6.ok || !l7.ok) throw new Error('rejected');
    expect(l3.level.moment).toEqual({ kind: 'guestBow', guestId: 'porter' });
    expect(l3.level.guests.find((g) => g.id === 'porter')?.trait).toBe('suitcase');
    expect(l6.level.moment).toEqual({ kind: 'batsCircle', roomIds: ['tower-1', 'tower-2', 'tower-3'] });
    expect(l7.level.moment).toEqual({ kind: 'shadowTipHat' });
  });

  it('the Hotel plays the moment from celebrate, and not under reduced motion', () => {
    const body = /celebrate\(cb: \(\) => void\): void \{([\s\S]*?)\n    \},/.exec(hotelSource)![1]!;
    expect(body).toContain('levelMoment');
    expect(body).toContain('.bow()');
    expect(body).toContain('curtainCall()');
    expect(body).toContain('{ circle }');
    expect(body.indexOf('if (reducedMotion) return;')).toBeLessThan(body.indexOf('.bow()'));
  });
});

describe('guest bow', () => {
  function make() {
    const scene = new THREE.Scene();
    const part = createGuestPart(scene, 'porter');
    part.update({ visible: true, trait: 'suitcase', position: new THREE.Vector3(0, 1, 0) });
    const group = scene.getObjectByName('guest:porter')!;
    return { part, group };
  }

  it('drops the suitcase to the floor, bows, stands up and leaves the case down, all within the moment', () => {
    const { part, group } = make();
    part.bow();
    expect(part.bowing).toBe(true);
    const trait = group.getObjectByName('trait:suitcase')!;
    expect(trait.parent).toBe(group);
    let t = 10;
    part.tick(t);
    let deepest = 0;
    const body = group.getObjectByName('body')!;
    for (let i = 0; i < Math.round(MOMENT_SECONDS * 60) + 2; i += 1) {
      t += 1 / 60;
      part.tick(t);
      deepest = Math.max(deepest, Math.abs(body.rotation.x));
    }
    expect(deepest).toBeGreaterThan(0.3);
    expect(part.bowing).toBe(false);
    expect(trait.position.y).toBeCloseTo(BOW_CASE_FLOOR_Y, 5);
  });

  it('does nothing under reduced motion', () => {
    const { part, group } = make();
    part.setReducedMotion(true);
    part.bow();
    expect(part.bowing).toBe(false);
    expect(group.getObjectByName('trait:suitcase')!.parent).not.toBe(group);
  });
});

describe('shadow curtain call', () => {
  function make() {
    const parent = new THREE.Group();
    return createShadowPart(parent, { base: new THREE.Vector3(0, 0, -5), height: 10 });
  }

  it('comes up, tips the hat and is hidden again in under two seconds', () => {
    const part = make();
    expect(part.visible).toBe(false);
    part.curtainCall();
    expect(part.calling).toBe(true);
    let maxAmount = 0;
    let maxTip = 0;
    for (let i = 0; i < Math.round(MOMENT_SECONDS * 60) + 2; i += 1) {
      part.tick(1 / 60);
      maxAmount = Math.max(maxAmount, part.amount);
      maxTip = Math.max(maxTip, Math.abs(part.hatAngle));
    }
    expect(maxAmount).toBeGreaterThan(0.5);
    expect(maxTip).toBeGreaterThan(0.3);
    expect(part.calling).toBe(false);
    expect(part.visible).toBe(false);
    expect(part.hatAngle).toBe(0);
  });

  it('does not run under reduced motion or while the haunting holds the figure up', () => {
    const reduced = make();
    reduced.setReducedMotion(true);
    reduced.curtainCall();
    expect(reduced.calling).toBe(false);
    const up = make();
    up.rise();
    up.curtainCall();
    expect(up.calling).toBe(false);
  });
});

describe('bats circle the tower', () => {
  it('flies the bats round the tower column, between its bottom and top, then hides them by the moment end', () => {
    const scene = new THREE.Scene();
    const pool = createParticlePool(scene);
    const part = createCelebrationPart(scene, pool, new THREE.Vector3(0, 9, 0));
    let done = 0;
    const circle = { centre: { x: 2, y: 0, z: 1 }, radius: 1.5, bottom: 1, top: 7 };
    part.start(() => (done += 1), { circle });
    const bats: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.name === 'celebration-bat') bats.push(o);
    });
    for (let t = 0; t < 1; t += 0.05) part.tick(0.05);
    const shown = bats.filter((b) => b.visible);
    expect(shown).toHaveLength(CELEBRATION_BATS);
    for (const b of shown) {
      expect(Math.hypot(b.position.x - 2, (b.position.z - 1) / 0.6)).toBeCloseTo(1.5, 5);
      expect(b.position.y).toBeGreaterThanOrEqual(1 - 0.26);
      expect(b.position.y).toBeLessThanOrEqual(7 + 0.26);
    }
    for (let t = 1; t < MOMENT_SECONDS + 0.05; t += 0.05) part.tick(0.05);
    expect(part.visibleBats).toBe(0);
    for (let t = 0; t < 1; t += 0.05) part.tick(0.05);
    expect(done).toBe(1);
  });
});
