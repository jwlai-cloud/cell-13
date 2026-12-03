// Feature: mansion, Property 36: The preview changes nothing and matches the commit
// **Validates: Requirements 15.7, 15.8, 15.9**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import { checkObjectives } from '../../src/level/objectives';
import { loadLevelFromJson } from '../../src/level/validate';
import { deriveSceneState } from '../../src/scene/deriveSceneState';
import { previewScene } from '../../src/scene/preview';
import level1Text from '../../levels/level-1.json?raw';
import level2Text from '../../levels/level-2.json?raw';
import level3Text from '../../levels/level-3.json?raw';
import level4Text from '../../levels/level-4.json?raw';
import level5Text from '../../levels/level-5.json?raw';
import level6Text from '../../levels/level-6.json?raw';
import level7Text from '../../levels/level-7.json?raw';
import level8Text from '../../levels/level-8.json?raw';
import sandboxText from '../../levels/sandbox.json?raw';

const levels = [level1Text, level2Text, level3Text, level4Text, level5Text, level6Text, level7Text, level8Text, sandboxText].map((t) => {
  const r = loadLevelFromJson(t);
  if (!r.ok) throw new Error(r.reason);
  return r.level;
});

const sceneOf = (level: (typeof levels)[number], cells: Map<string, string>) => {
  const result = evaluate(cells, level.grid);
  return { result, scene: deriveSceneState(level, result, checkObjectives(level, result), 0, false, 'A1') };
};

const caseArb = fc.integer({ min: 0, max: levels.length - 1 }).chain((i) => {
  const level = levels[i]!;
  const cell = fc
    .tuple(fc.integer({ min: 0, max: level.grid.columns - 1 }), fc.integer({ min: 1, max: level.grid.rows }))
    .map(([c, r]) => `${String.fromCharCode(65 + c)}${r}`);
  const text = fc.oneof(
    fc.integer({ min: 0, max: 1200 }).map(String),
    cell.map((a) => `=${a}`),
    fc.tuple(cell, cell).map(([a, b]) => `=SUM(${a}:${b})`),
    fc.string({ maxLength: 10 }),
  );
  return fc.record({
    i: fc.constant(i),
    edits: fc.array(fc.tuple(cell, text), { maxLength: 6 }),
    cell,
    draft: text,
  });
});

describe('Property 36: the preview', () => {
  it('leaves the Cell texts unchanged and agrees with committing the Draft', () => {
    fc.assert(
      fc.property(caseArb, ({ i, edits, cell, draft }) => {
        const level = levels[i]!;
        const cells = new Map(Object.entries(level.initialCells));
        for (const [a, t] of edits) cells.set(a, t);
        const before = new Map(cells);
        const { scene } = sceneOf(level, cells);
        const p = previewScene(level, cells, scene, cell, draft);
        expect(cells).toEqual(before);
        if (draft.trim() === '' || draft === (cells.get(cell) ?? '')) {
          expect(p).toBeNull();
          return;
        }
        expect(p).not.toBeNull();
        const committed = new Map(cells);
        committed.set(cell, draft);
        const after = sceneOf(level, committed);
        const broken =
          after.result.cycleMembers.length > 0 ||
          after.result.diagnostics.some((d) => d.address === cell && (d.kind === 'parse' || d.kind === 'range'));
        if (broken) {
          expect(p!.value).toBeNull();
          expect(p!.corridors).toEqual([]);
          return;
        }
        expect(p!.value).toBe(after.result.values.get(cell) ?? 0);
        const key = (c: { fromRoomId: string; toRoomId: string }) => `${c.fromRoomId}>${c.toRoomId}`;
        const now = new Set(scene.corridors.map(key));
        const next = new Set(after.scene.corridors.map(key));
        for (const c of p!.corridors) {
          expect(next.has(key(c))).toBe(true);
          expect(now.has(key(c))).toBe(false);
        }
      }),
      { numRuns: 200 },
    );
  });
});
