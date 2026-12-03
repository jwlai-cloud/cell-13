import { describe, expect, it } from 'vitest';
import { loadLevelFromJson, validateLevel } from '../../../src/level/validate';

function fixture(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: 'level-example',
    name: 'The Corridor',
    grid: { columns: 3, rows: 3 },
    initialCells: { A1: '7' },
    rooms: [
      { id: 'lobby', cell: 'A1', position: { col: 0, floor: 0 } },
      { id: 'annex', cell: 'B1', position: { col: 1, floor: 0 } },
    ],
    guests: [{ id: 'porter', roomId: 'lobby', trait: 'suitcase' }],
    objectives: [
      { kind: 'roomLit', roomId: 'lobby' },
      { kind: 'guestReachesRoom', guestId: 'porter', sourceRoomId: 'lobby', targetRoomId: 'annex' },
    ],
    storedSolution: [{ cell: 'B1', text: '=A1' }],
    notes: { opening: 'Open.', hint: 'Hint.', solved: 'Solved.' },
  };
}

function failureOf(data: unknown) {
  const result = validateLevel(data);
  if (result.ok) throw new Error('expected the level to be rejected');
  return result;
}

describe('validateLevel', () => {
  it('accepts a valid level and returns it', () => {
    const data = fixture();
    const result = validateLevel(data);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.level).toEqual(data);
  });

  it('rejects a missing schemaVersion', () => {
    const data = fixture();
    delete data.schemaVersion;
    expect(failureOf(data).fieldPath).toBe('schemaVersion');
  });

  it('rejects an unsupported schemaVersion', () => {
    const data = { ...fixture(), schemaVersion: 2 };
    const failure = failureOf(data);
    expect(failure.fieldPath).toBe('schemaVersion');
    expect(failure.reason).toContain('unsupported');
  });

  it('rejects a non-object level', () => {
    expect(failureOf(null).ok).toBe(false);
    expect(failureOf([]).ok).toBe(false);
  });

  it('rejects a grid larger than 6x6 with the exact path', () => {
    expect(failureOf({ ...fixture(), grid: { columns: 7, rows: 3 } }).fieldPath).toBe('grid.columns');
    expect(failureOf({ ...fixture(), grid: { columns: 3, rows: 0 } }).fieldPath).toBe('grid.rows');
  });

  it('rejects an initial cell outside the grid', () => {
    expect(failureOf({ ...fixture(), initialCells: { D1: '1' } }).fieldPath).toBe('initialCells.D1');
  });

  it('rejects a room cell outside the grid with an indexed path', () => {
    const data = fixture();
    (data.rooms as { cell: string }[])[1]!.cell = 'D9';
    expect(failureOf(data).fieldPath).toBe('rooms[1].cell');
  });

  it('rejects a room whose position differs from the one its cell implies (Charm 7.6)', () => {
    const column = fixture();
    (column.rooms as { position: { col: number; floor: number } }[])[1]!.position = { col: 2, floor: 0 };
    const failure = failureOf(column);
    expect(failure.fieldPath).toBe('rooms[1].position');
    expect(failure.reason).toContain('B1');
    const floor = fixture();
    (floor.rooms as { position: { col: number; floor: number } }[])[0]!.position = { col: 0, floor: 1 };
    expect(failureOf(floor).fieldPath).toBe('rooms[0].position');
  });

  it('accepts a room whose position equals the cell-implied position', () => {
    const data = fixture();
    (data.rooms as { cell: string; position: { col: number; floor: number } }[])[1] = {
      cell: 'C3',
      position: { col: 2, floor: 2 },
      id: 'annex',
    } as never;
    expect(validateLevel(data).ok).toBe(true);
  });

  it('rejects a duplicate room id', () => {
    const data = fixture();
    (data.rooms as { id: string }[])[1]!.id = 'lobby';
    expect(failureOf(data).fieldPath).toBe('rooms[1].id');
  });

  it('rejects a guest in an unknown room', () => {
    const data = fixture();
    (data.guests as { roomId: string }[])[0]!.roomId = 'nowhere';
    expect(failureOf(data).fieldPath).toBe('guests[0].roomId');
  });

  it('rejects a bad trait', () => {
    const data = fixture();
    (data.guests as { trait: string }[])[0]!.trait = 'cape';
    expect(failureOf(data).fieldPath).toBe('guests[0].trait');
  });

  it('rejects an objective that names an unknown room', () => {
    const data = fixture();
    (data.objectives as { roomId: string }[])[0]!.roomId = 'ghost';
    expect(failureOf(data).fieldPath).toBe('objectives[0].roomId');
  });

  it('rejects an objective that names an unknown guest or target room', () => {
    const a = fixture();
    (a.objectives as { guestId: string }[])[1]!.guestId = 'ghost';
    expect(failureOf(a).fieldPath).toBe('objectives[1].guestId');
    const b = fixture();
    (b.objectives as { targetRoomId: string }[])[1]!.targetRoomId = 'ghost';
    expect(failureOf(b).fieldPath).toBe('objectives[1].targetRoomId');
  });

  it('rejects an unsupported objective kind', () => {
    const data = fixture();
    (data.objectives as { kind: string }[])[0]!.kind = 'sumEquals';
    expect(failureOf(data).fieldPath).toBe('objectives[0].kind');
  });

  it('accepts objective labels and guest wishes up to 80 characters', () => {
    const data = fixture();
    (data.objectives as { label?: string }[])[0]!.label = 'x'.repeat(80);
    (data.guests as { wish?: string }[])[0]!.wish = 'y'.repeat(80);
    expect(validateLevel(data).ok).toBe(true);
  });

  it('rejects an objective label that is too long or not a string', () => {
    const long = fixture();
    (long.objectives as { label?: string }[])[1]!.label = 'x'.repeat(81);
    expect(failureOf(long).fieldPath).toBe('objectives[1].label');
    const wrong = fixture();
    (wrong.objectives as { label?: unknown }[])[0]!.label = 5;
    expect(failureOf(wrong).fieldPath).toBe('objectives[0].label');
  });

  it('rejects a guest wish that is too long or not a string', () => {
    const long = fixture();
    (long.guests as { wish?: string }[])[0]!.wish = 'y'.repeat(81);
    expect(failureOf(long).fieldPath).toBe('guests[0].wish');
    const wrong = fixture();
    (wrong.guests as { wish?: unknown }[])[0]!.wish = { text: 'hi' };
    expect(failureOf(wrong).fieldPath).toBe('guests[0].wish');
  });

  it('rejects a stored solution cell outside the grid', () => {
    const data = fixture();
    (data.storedSolution as { cell: string }[])[0]!.cell = 'C4';
    expect(failureOf(data).fieldPath).toBe('storedSolution[0].cell');
  });

  it('rejects a missing note', () => {
    const data = fixture();
    (data.notes as { hint?: string }).hint = '';
    expect(failureOf(data).fieldPath).toBe('notes.hint');
  });

  it('reports the first failure in top-down order', () => {
    const data = fixture();
    (data.rooms as { cell: string }[])[0]!.cell = 'Z9';
    (data.guests as { trait: string }[])[0]!.trait = 'cape';
    expect(failureOf(data).fieldPath).toBe('rooms[0].cell');
  });
});

describe('loadLevelFromJson', () => {
  it('loads valid JSON text', () => {
    expect(loadLevelFromJson(JSON.stringify(fixture())).ok).toBe(true);
  });

  it('converts a JSON syntax error into the same failure shape', () => {
    const result = loadLevelFromJson('{ "schemaVersion": 1,');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldPath).toBe('');
      expect(result.reason).toContain('not valid JSON');
    }
  });
});

describe('empty objectives (free play)', () => {
  it('accepts empty objectives when storedSolution is also empty', () => {
    const data = fixture();
    data.objectives = [];
    data.storedSolution = [];
    expect(validateLevel(data).ok).toBe(true);
  });

  it('rejects empty objectives with a non-empty storedSolution, naming objectives', () => {
    const data = fixture();
    data.objectives = [];
    data.storedSolution = [{ cell: 'B2', text: '5' }];
    expect(failureOf(data)).toMatchObject({ fieldPath: 'objectives' });
  });
});

describe('validateLevel: the optional guide field (Mansion design A)', () => {
  const withGuide = (guide: unknown) => ({ ...fixture(), guide });

  it('accepts a Level without guide and every valid guide', () => {
    expect(validateLevel(fixture()).ok).toBe(true);
    expect(validateLevel(withGuide({ mode: 'steps' })).ok).toBe(true);
    expect(validateLevel(withGuide({ mode: 'steps', buttons: ['digits'], tutorial: true })).ok).toBe(true);
    expect(validateLevel(withGuide({ mode: 'goal', buttons: ['=', 'SUM(', ')'], answer: 'Try =SUM(B1:B2).' })).ok).toBe(true);
    expect(validateLevel(withGuide({ mode: 'nudge', buttons: [] })).ok).toBe(true);
  });

  it('names the exact field of every bad guide', () => {
    const cases: Array<[unknown, string]> = [
      [5, 'guide'],
      [[], 'guide'],
      [{}, 'guide.mode'],
      [{ mode: 'loud' }, 'guide.mode'],
      [{ mode: 'steps', buttons: 'digits' }, 'guide.buttons'],
      [{ mode: 'steps', buttons: ['digits', 'IF('] }, 'guide.buttons[1]'],
      [{ mode: 'steps', buttons: ['=', '='] }, 'guide.buttons[1]'],
      [{ mode: 'steps', tutorial: 'yes' }, 'guide.tutorial'],
      [{ mode: 'goal', answer: '' }, 'guide.answer'],
      [{ mode: 'goal', answer: 'x'.repeat(121) }, 'guide.answer'],
      [{ mode: 'goal', answer: 7 }, 'guide.answer'],
    ];
    for (const [guide, path] of cases) expect(failureOf(withGuide(guide)).fieldPath, JSON.stringify(guide)).toBe(path);
  });

  it('accepts an answer of exactly 120 characters', () => {
    expect(validateLevel(withGuide({ mode: 'goal', answer: 'x'.repeat(120) })).ok).toBe(true);
  });
});

describe('validateLevel: the optional moment field (handover 18)', () => {
  const withMoment = (moment: unknown) => ({ ...fixture(), moment });

  it('accepts a Level without moment and every valid moment', () => {
    expect(validateLevel(withMoment(undefined)).ok).toBe(true);
    expect(validateLevel(withMoment({ kind: 'guestBow', guestId: 'porter' })).ok).toBe(true);
    expect(validateLevel(withMoment({ kind: 'batsCircle', roomIds: ['lobby', 'annex'] })).ok).toBe(true);
    expect(validateLevel(withMoment({ kind: 'shadowTipHat' })).ok).toBe(true);
  });

  it('names the exact field of every bad moment', () => {
    const cases: Array<[unknown, string]> = [
      ['bow', 'moment'],
      [[], 'moment'],
      [{}, 'moment.kind'],
      [{ kind: 'fireworks' }, 'moment.kind'],
      [{ kind: 'guestBow' }, 'moment.guestId'],
      [{ kind: 'guestBow', guestId: 'nobody' }, 'moment.guestId'],
      [{ kind: 'batsCircle' }, 'moment.roomIds'],
      [{ kind: 'batsCircle', roomIds: [] }, 'moment.roomIds'],
      [{ kind: 'batsCircle', roomIds: ['lobby', 'attic'] }, 'moment.roomIds[1]'],
    ];
    for (const [moment, path] of cases) expect(failureOf(withMoment(moment)).fieldPath, JSON.stringify(moment)).toBe(path);
  });
});
