import { describe, expect, it } from 'vitest';
import { loadLevelFromJson } from '../../../src/level/validate';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import sandboxText from '../../../levels/sandbox.json?raw';

const files: Record<string, string> = {
  'level-1.json': level1Text,
  'level-2.json': level2Text,
  'sandbox.json': sandboxText,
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

  it('loads and validates the sandbox: 6 by 6, a Room for every Cell, four Guests, no objectives', () => {
    const level = load('sandbox.json');
    expect(level.grid).toEqual({ columns: 6, rows: 6 });
    expect(level.rooms).toHaveLength(36);
    expect(new Set(level.rooms.map((r) => r.cell)).size).toBe(36);
    for (const room of level.rooms) {
      const col = room.cell.charCodeAt(0) - 65;
      const row = Number(room.cell.slice(1));
      expect(room.position).toEqual({ col, floor: row - 1 });
    }
    expect(level.guests).toHaveLength(4);
    expect(level.objectives).toEqual([]);
    expect(level.storedSolution).toEqual([]);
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
