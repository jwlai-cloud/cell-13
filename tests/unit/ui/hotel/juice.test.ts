import { describe, expect, it } from 'vitest';
import type { SceneState } from '../../../../src/scene/deriveSceneState';
import { diffJuice } from '../../../../src/ui/hotel/juice';
import hotelSource from '../../../../src/ui/hotel/Hotel.ts?raw';

function scene(over: Partial<SceneState> = {}): SceneState {
  return {
    rooms: [
      { roomId: 'a', lit: false, value: 0, seats: 0 },
      { roomId: 'b', lit: false, value: 0, seats: 0 },
    ],
    corridors: [],
    guests: [
      { guestId: 'g1', roomId: 'a', trait: 'hat', seat: -1, wish: null },
      { guestId: 'g2', roomId: 'b', trait: 'suitcase', seat: -1, wish: null },
    ],
    levelComplete: false,
    easterEggFlickerTick: 0,
    selectedRoomId: null,
    selectedCell: 'B2',
    guide: { say: null, coachCell: null, preview: null },
    invalid: { tick: 0, roomId: null },
    haunted: { active: false, loopRoomIds: [], startTick: 0, endTick: 0 },
    finale: { kind: null, active: false },
    ...over,
  };
}

const withRoomA = (lit: boolean, value: number): SceneState =>
  scene({ rooms: [{ roomId: 'a', lit, value, seats: 0 }, { roomId: 'b', lit: false, value: 0, seats: 0 }] });

describe('diffJuice (Charm 13)', () => {
  it('answers nothing for the first state after a Level loads', () => {
    expect(diffJuice(null, withRoomA(true, 5))).toEqual([]);
  });

  it('bounces a Room whose value changed, and does nothing when nothing changed', () => {
    expect(diffJuice(withRoomA(true, 5), withRoomA(true, 9))).toEqual([{ kind: 'bounce', roomId: 'a' }]);
    expect(diffJuice(withRoomA(true, 5), withRoomA(true, 5))).toEqual([]);
  });

  it('pops the lamp and cheers the Guest in the Room when a Room lights', () => {
    expect(diffJuice(withRoomA(false, 0), withRoomA(true, 5))).toEqual([
      { kind: 'bounce', roomId: 'a' },
      { kind: 'popLamp', roomId: 'a' },
      { kind: 'cheer', guestId: 'g1' },
    ]);
  });

  it('does not pop the lamp when a lit Room only changes value or goes dark', () => {
    expect(diffJuice(withRoomA(true, 5), withRoomA(true, 7)).some((a) => a.kind === 'popLamp')).toBe(false);
    expect(diffJuice(withRoomA(true, 5), withRoomA(false, 0)).map((a) => a.kind)).toEqual(['bounce']);
  });

  it('shrugs the Guest of the matching Room on a risen invalid tick', () => {
    const next = scene({ invalid: { tick: 1, roomId: 'b' } });
    expect(diffJuice(scene(), next)).toEqual([{ kind: 'shrug', guestId: 'g2' }]);
  });

  it('shrugs the first Guest when the Cell has no Room or the Room has no Guest', () => {
    expect(diffJuice(scene(), scene({ invalid: { tick: 1, roomId: null } }))).toEqual([{ kind: 'shrug', guestId: 'g1' }]);
    const empty = scene({ guests: [{ guestId: 'g1', roomId: 'a', trait: 'hat', seat: -1, wish: null }], invalid: { tick: 1, roomId: 'b' } });
    expect(diffJuice(scene(), empty)).toEqual([{ kind: 'shrug', guestId: 'g1' }]);
  });

  it('does not shrug again for the same tick', () => {
    const s = scene({ invalid: { tick: 2, roomId: 'a' } });
    expect(diffJuice(s, s)).toEqual([]);
  });
});

describe('Hotel wiring (Charm 13)', () => {
  it('diffs SceneState into Room, Guest and particle calls and skips them under reduced motion', () => {
    expect(hotelSource).toContain('diffJuice(prevScene, state)');
    expect(hotelSource).toContain('.bounce()');
    expect(hotelSource).toContain('.popLamp()');
    expect(hotelSource).toContain(".emit('sparkle'");
    expect(hotelSource).toContain('.cheer()');
    expect(hotelSource).toContain('.shrug()');
    expect(hotelSource).toContain('if (!reducedMotion) for (const action of diffJuice');
  });

  it('learns about invalid edits only through SceneState, never raw Cell text', () => {
    expect(hotelSource).not.toMatch(/getCellText|evaluator\//);
  });
});
