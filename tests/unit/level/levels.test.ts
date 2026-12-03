import { describe, expect, it } from 'vitest';
import { loadLevelFromJson } from '../../../src/level/validate';
import level1Text from '../../../levels/level-1.json?raw';
import level2Text from '../../../levels/level-2.json?raw';
import level3Text from '../../../levels/level-3.json?raw';
import level4Text from '../../../levels/level-4.json?raw';
import level5Text from '../../../levels/level-5.json?raw';
import sandboxText from '../../../levels/sandbox.json?raw';

const files: Record<string, string> = {
  'level-1.json': level1Text,
  'level-2.json': level2Text,
  'level-3.json': level3Text,
  'level-4.json': level4Text,
  'level-5.json': level5Text,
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

  it('loads and validates Level 3 "The Long Table"', () => {
    const level = load('level-3.json');
    expect(level.name).toBe('The Long Table');
    expect(level.grid).toEqual({ columns: 3, rows: 3 });
    expect(level.rooms.map((r) => r.cell)).toEqual(['A1', 'B1', 'C1', 'B2']);
    expect(level.rooms.find((r) => r.cell === 'B2')?.span).toBe(3);
    expect(level.guests.map((g) => g.trait).sort()).toEqual(['hat', 'monocle', 'suitcase']);
    expect(level.guests.every((g) => (g.wish ?? '').length > 0)).toBe(true);
    expect(level.objectives.map((o) => o.kind)).toEqual(['roomLit', 'roomSumsRooms']);
    expect(level.objectives.every((o) => (o.label ?? '').length > 0)).toBe(true);
    expect(level.initialCells).toEqual({ A1: '4', B1: '7', C1: '9' });
    expect(level.storedSolution).toEqual([{ cell: 'B2', text: '=SUM(A1:C1)' }]);
    expect(level.notes.hint).toContain('=SUM(A1:C1)');
  });

  it('loads and validates Level 4 \"The Loop\" and Level 5 \"Cell 13\"', () => {
    const l4 = load('level-4.json');
    expect(l4.name).toBe('The Loop');
    expect(l4.initialCells).toEqual({ A2: '=C2', B2: '=A2', C2: '=B2' });
    expect(l4.objectives.map((o) => o.kind)).toEqual(['noCycle', 'roomsLit']);
    expect(l4.storedSolution).toEqual([{ cell: 'C2', text: '5' }]);
    const l5 = load('level-5.json');
    expect(l5.name).toBe('Cell 13');
    expect(l5.finale).toBe('thirteenthRoom');
    expect(l5.objectives.map((o) => o.kind)).toEqual(['cellEqualsViaFormula']);
    expect(l5.storedSolution).toEqual([{ cell: 'C3', text: '=SUM(B1:B2)' }]);
  });

  it('ships five Levels, so the Goal_Bar can read \"of 5\"', () => {
    const levels = ['level-1.json', 'level-2.json', 'level-3.json', 'level-4.json', 'level-5.json'];
    expect(levels.map((f) => load(f).id)).toEqual(['level-1', 'level-2', 'level-3', 'level-4', 'level-5']);
  });

  it('keeps formulas out of every Wish, opening note and label, and out of the Level 4 and 5 hints', () => {
    const formula = /=\s*[A-Za-z]/;
    for (const file of ['level-1.json', 'level-2.json', 'level-3.json', 'level-4.json', 'level-5.json']) {
      const level = load(file);
      for (const g of level.guests) expect(g.wish ?? '', `${file} wish`).not.toMatch(formula);
      expect(level.notes.opening, `${file} opening`).not.toMatch(formula);
      for (const o of level.objectives) expect(o.label ?? '', `${file} label`).not.toMatch(formula);
    }
    for (const file of ['level-4.json', 'level-5.json']) {
      expect(load(file).notes.hint, `${file} hint`).not.toMatch(formula);
    }
  });

  it('allows a Formula_Answer only in notes.hint of Levels 1 to 3 and in guide.answer (Mansion 17.11)', () => {
    const formula = /=\s*[A-Za-z]/;
    const strings = (value: unknown, path: string, out: Array<[string, string]>): void => {
      if (typeof value === 'string') out.push([path, value]);
      else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
      else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) strings(v, `${path}.${k}`, out);
    };
    for (const [n, file] of ['level-1.json', 'level-2.json', 'level-3.json', 'level-4.json', 'level-5.json'].entries()) {
      const raw = JSON.parse(files[file]!) as Record<string, unknown>;
      // Cell texts and the stored solution are formulas by nature; they are data, not copy.
      const { initialCells: _i, storedSolution: _s, ...copy } = raw;
      const found: Array<[string, string]> = [];
      strings(copy, '', found);
      for (const [path, text] of found) {
        const allowed = path === '.guide.answer' || (path === '.notes.hint' && n < 3);
        if (!allowed) expect(text, `${file} ${path}`).not.toMatch(formula);
      }
    }
  });

  it('gives every Level the guide of the design table (Mansion design A)', () => {
    expect(load('level-1.json').guide).toEqual({ mode: 'steps', buttons: ['digits'], tutorial: true });
    expect(load('level-2.json').guide).toEqual({ mode: 'steps', buttons: ['='] });
    expect(load('level-3.json').guide).toEqual({ mode: 'steps', buttons: ['=', 'SUM(', ')'] });
    expect(load('level-4.json').guide).toEqual({ mode: 'nudge', buttons: ['digits', '='] });
    const g5 = load('level-5.json').guide;
    expect(g5?.mode).toBe('goal');
    expect(g5?.buttons).toEqual(['=', 'SUM(', ')']);
    expect(g5?.answer).toBe('Try =SUM(B1:B2) in C3. Seven and six make 13. Then press Enter.');
    expect(load('sandbox.json').guide).toBeUndefined();
  });

  it('keeps the exact answer in the hints of Levels 1 to 3', () => {
    expect(load('level-2.json').notes.hint).toContain('=A1');
    expect(load('level-3.json').notes.hint).toContain('=SUM(A1:C1)');
    const l1 = load('level-1.json');
    expect(l1.notes.hint.length).toBeGreaterThan(0);
  });

  it('keeps every Level note at most 120 characters', () => {
    for (const file of ['level-1.json', 'level-2.json', 'level-3.json', 'level-4.json', 'level-5.json']) {
      const { notes } = load(file);
      for (const text of [notes.opening, notes.hint, notes.solved]) expect(text.length).toBeLessThanOrEqual(120);
    }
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
