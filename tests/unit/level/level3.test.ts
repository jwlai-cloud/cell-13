// Level 3 "The Chain" (More rounds brief): a reference to a reference. B1 follows A1, then C1 follows B1.
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import { deriveSceneState } from '../../../src/scene/deriveSceneState';
import level3Text from '../../../levels/level-3.json?raw';

const loaded = loadLevelFromJson(level3Text);
if (!loaded.ok) throw new Error(`${loaded.fieldPath}: ${loaded.reason}`);
const level = loaded.level;

function play(edits: Record<string, string>) {
  const cells = new Map(Object.entries({ ...level.initialCells, ...edits }));
  const result = evaluate(cells, level.grid);
  const report = checkObjectives(level, result);
  const scene = deriveSceneState(level, result, report, 0, false, 'C1');
  return { report, met: report.statuses.map((s) => s.met), porter: scene.guests.find((g) => g.guestId === 'porter')!.roomId, scene };
}

describe('Level 3 "The Chain"', () => {
  it('starts with the porter in the lobby and both goals unmet', () => {
    const s = play({});
    expect(s.met).toEqual([false, false]);
    expect(s.porter).toBe('lobby');
  });

  it('meets the first goal with B1 =A1 and moves the porter one room', () => {
    const s = play({ B1: '=A1' });
    expect(s.met).toEqual([true, false]);
    expect(s.porter).toBe('annex');
  });

  it('solves with B1 =A1 then C1 =B1: two corridors in a row and the porter in C1', () => {
    const s = play({ B1: '=A1', C1: '=B1' });
    expect(s.report.allMet).toBe(true);
    expect(s.porter).toBe('suite');
    expect(s.scene.corridors).toEqual([
      { fromRoomId: 'lobby', toRoomId: 'annex' },
      { fromRoomId: 'annex', toRoomId: 'suite' },
    ]);
  });

  it('does not count C1 =A1 for the second goal: C1 must reference B1', () => {
    const s = play({ B1: '=A1', C1: '=A1' });
    expect(s.met).toEqual([true, false]);
    expect(s.porter).toBe('annex');
  });

  it('does not count plain numbers, and keeps the porter home while the first hop is unmet', () => {
    expect(play({ B1: '3', C1: '3' }).met).toEqual([false, false]);
    const s = play({ B1: '5', C1: '=B1' });
    expect(s.met).toEqual([false, true]);
    expect(s.report.allMet).toBe(false);
    expect(s.porter).toBe('lobby');
  });
});
