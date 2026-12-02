import { describe, expect, it } from 'vitest';
import { loadLevelFromJson } from '../../../src/level/validate';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';

const files: Record<string, string> = {
  'level-1.json': level1Text,
  'level-2.json': level2Text,
};

function load(file: string) {
  const result = loadLevelFromJson(files[file] ?? '');
  if (!result.ok) throw new Error(`${file}: ${result.fieldPath}: ${result.reason}`);
  return result.level;
}

describe('shipped levels', () => {
  it('loads and validates Level 1 "Lights On"', () => {
    const level = load('level-1.json');
    expect(level.name).toBe('Lights On');
    expect(level.rooms.map((r) => r.cell)).toEqual(['B2']);
    expect(level.guests).toHaveLength(1);
    expect(level.objectives.map((o) => o.kind)).toEqual(['roomLit']);
  });

  it('loads and validates Level 2 "The Corridor"', () => {
    const level = load('level-2.json');
    expect(level.name).toBe('The Corridor');
    expect(level.rooms.length).toBeGreaterThanOrEqual(2);
    expect(level.objectives.some((o) => o.kind === 'guestReachesRoom')).toBe(true);
    expect(level.storedSolution).toEqual([{ cell: 'B1', text: '=A1' }]);
  });

  it('keeps every Auditor note non-empty and ending in a next step', () => {
    for (const file of ['level-1.json', 'level-2.json']) {
      const { notes } = load(file);
      for (const text of [notes.opening, notes.hint]) {
        expect(text.trim().length).toBeGreaterThan(0);
        expect(text.trim()).toMatch(/[.]$/);
      }
      expect(notes.solved.trim().length).toBeGreaterThan(0);
    }
  });
});
