import { describe, expect, it } from 'vitest';
import { evaluate } from '../../../src/evaluator/evaluate';
import { checkObjectives } from '../../../src/level/objectives';
import { loadLevelFromJson } from '../../../src/level/validate';
import { deriveSceneState } from '../../../src/scene/deriveSceneState';
import { previewScene } from '../../../src/scene/preview';
import level2Text from '../../../levels/level-2.json?raw';
import level4Text from '../../../levels/level-4.json?raw';

function load(text: string) {
  const r = loadLevelFromJson(text);
  if (!r.ok) throw new Error(r.reason);
  return r.level;
}

function sceneOf(level: ReturnType<typeof load>, cells: Map<string, string>) {
  const result = evaluate(cells, level.grid);
  return deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'B2');
}

describe('previewScene', () => {
  const level = load(level2Text);
  const cells = new Map(Object.entries(level.initialCells));
  const o = level.objectives.find((x) => x.kind === 'guestReachesRoom');
  if (!o || o.kind !== 'guestReachesRoom') throw new Error('Level 2 shape');
  const source = level.rooms.find((r) => r.id === o.sourceRoomId)!;
  const target = level.rooms.find((r) => r.id === o.targetRoomId)!;

  it('previews a reference: the value it would take, lit, and one new corridor', () => {
    const current = sceneOf(level, cells);
    const p = previewScene(level, cells, current, target.cell, `=${source.cell}`);
    expect(p).toEqual({
      cell: target.cell,
      roomId: target.id,
      value: Number(level.initialCells[source.cell] ?? 0),
      lit: true,
      corridors: [{ fromRoomId: source.id, toRoomId: target.id }],
    });
    expect(p!.value).toBeGreaterThan(0);
  });

  it('gives no value and no corridor for a Draft that does not parse', () => {
    const p = previewScene(level, cells, sceneOf(level, cells), target.cell, '=A1+');
    expect(p).toMatchObject({ value: null, lit: false, corridors: [] });
  });

  it('gives no value and no corridor for a Draft that would loop', () => {
    const p = previewScene(level, cells, sceneOf(level, cells), source.cell, `=${source.cell}`);
    expect(p).toMatchObject({ value: null, lit: false, corridors: [] });
  });

  it('returns null for an empty Draft or one equal to the committed text', () => {
    expect(previewScene(level, cells, sceneOf(level, cells), target.cell, '')).toBeNull();
    expect(previewScene(level, cells, sceneOf(level, cells), target.cell, '   ')).toBeNull();
    const committed = cells.get(source.cell) ?? '';
    if (committed !== '') expect(previewScene(level, cells, sceneOf(level, cells), source.cell, committed)).toBeNull();
  });

  it('never changes the Cell texts', () => {
    const before = new Map(cells);
    previewScene(level, cells, sceneOf(level, cells), target.cell, `=${source.cell}`);
    expect(cells).toEqual(before);
  });

  it('a Draft that breaks the Level 4 loop previews its value', () => {
    const l4 = load(level4Text);
    const c4 = new Map(Object.entries(l4.initialCells));
    const p = previewScene(l4, c4, sceneOf(l4, c4), 'A2', '5');
    expect(p).toMatchObject({ cell: 'A2', value: 5, lit: true });
  });
});
