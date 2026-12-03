// Property 4: Level save/load round trip
// **Validates: Requirements 11.6, 17.2**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { validateLevel } from '../../src/level/validate';
import type { GuestTrait, LevelSchema, Objective } from '../../src/level/schema';
import type { CellAddress, GridShape } from '../../src/evaluator/types';

const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

function inGridAddresses(grid: GridShape): CellAddress[] {
  const addresses: CellAddress[] = [];
  for (let row = 1; row <= grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      addresses.push(`${COLUMNS[column]}${row}`);
    }
  }
  return addresses;
}

// fast-check records may have a null prototype, which toStrictEqual tells apart from JSON.parse output.
const gridArb: fc.Arbitrary<GridShape> = fc.record(
  {
    columns: fc.integer({ min: 1, max: 6 }),
    rows: fc.integer({ min: 1, max: 6 }),
  },
  { noNullPrototype: true },
);

// Any code point, at most 64 UTF-16 characters (the validator's cell text limit).
const cellTextArb = fc.string({ unit: 'binary', maxLength: 32 }).map((s) => s.slice(0, 64));
const wordArb = fc.string({ unit: 'binary', minLength: 1, maxLength: 40 }).filter((s) => s.trim().length > 0);
const traitArb: fc.Arbitrary<GuestTrait> = fc.constantFrom('hat', 'suitcase', 'monocle');
// Optional label and wish: any code points, at most 80 UTF-16 characters (the validator's limit).
const labelArb = fc.string({ unit: 'binary', maxLength: 40 }).map((s) => s.slice(0, 80));

const levelArb: fc.Arbitrary<LevelSchema> = gridArb.chain((grid) => {
  const addresses = inGridAddresses(grid);
  const addressArb = fc.constantFrom(...addresses);
  return fc
    .record({
      id: wordArb,
      name: wordArb,
      initialCells: fc.dictionary(addressArb, cellTextArb, { maxKeys: 36, noNullPrototype: true }),
      rooms: fc.array(fc.record({ cell: addressArb }), { maxLength: 6 }),
      guestSeeds: fc.array(
        fc.record({ pick: fc.nat(), trait: traitArb, wish: fc.option(labelArb, { nil: undefined }) }),
        { maxLength: 4 },
      ),
      objectiveSeeds: fc.array(
        fc.record({
          lit: fc.boolean(),
          kindPick: fc.nat({ max: 5 }),
          value: fc.integer({ min: 0, max: 999 }),
          a: fc.nat(),
          b: fc.nat(),
          c: fc.nat(),
          label: fc.option(labelArb, { nil: undefined }),
        }),
        { maxLength: 4 },
      ),
      finale: fc.boolean(),
      storedSolution: fc.array(fc.record({ cell: addressArb, text: cellTextArb }, { noNullPrototype: true }), { maxLength: 6 }),
      notes: fc.record({ opening: wordArb, hint: wordArb, solved: wordArb }, { noNullPrototype: true }),
      // Mansion: the optional guide field (mode, distinct buttons, tutorial flag, answer of 1 to 120 characters).
      guide: fc.option(
        fc.record(
          {
            mode: fc.constantFrom('steps' as const, 'nudge' as const, 'goal' as const),
            buttons: fc.uniqueArray(fc.constantFrom('digits' as const, '=' as const, 'SUM(' as const, ')' as const)),
            tutorial: fc.boolean(),
            answer: fc.string({ minLength: 1, maxLength: 120 }),
          },
          { requiredKeys: ['mode'], noNullPrototype: true },
        ),
        { nil: undefined },
      ),
    })
    .map((seed): LevelSchema => {
      const rooms = seed.rooms.map((room, i) => ({
        id: `room-${i}`,
        cell: room.cell,
        // The validator requires the position the cell implies (column letter, row minus 1).
        position: { col: room.cell.charCodeAt(0) - 65, floor: Number(room.cell.slice(1)) - 1 },
      }));
      const guests =
        rooms.length === 0
          ? []
          : seed.guestSeeds.map((g, i) => ({
              id: `guest-${i}`,
              roomId: rooms[g.pick % rooms.length]!.id,
              trait: g.trait,
              ...(g.wish === undefined ? {} : { wish: g.wish }),
            }));
      const objectives: Objective[] = [];
      if (rooms.length > 0) {
        for (const o of seed.objectiveSeeds) {
          const label = o.label === undefined ? {} : { label: o.label };
          if (o.kindPick === 0) {
            objectives.push({ kind: 'noCycle', ...label });
          } else if (o.kindPick === 1) {
            objectives.push({ kind: 'roomsLit', roomIds: rooms.slice(0, 1 + (o.a % rooms.length)).map((r) => r.id), ...label });
          } else if (o.kindPick === 2) {
            objectives.push({ kind: 'cellEqualsViaFormula', cell: rooms[o.b % rooms.length]!.cell, value: o.value, ...label });
          } else if (o.lit || guests.length === 0) {
            objectives.push({ kind: 'roomLit', roomId: rooms[o.a % rooms.length]!.id, ...label });
          } else {
            objectives.push({
              kind: 'guestReachesRoom',
              guestId: guests[o.a % guests.length]!.id,
              sourceRoomId: rooms[o.b % rooms.length]!.id,
              targetRoomId: rooms[o.c % rooms.length]!.id,
              ...label,
            });
          }
        }
      }
      return {
        schemaVersion: 1,
        id: seed.id,
        name: seed.name,
        grid,
        initialCells: seed.initialCells,
        rooms,
        guests,
        objectives,
        ...(seed.finale ? { finale: 'thirteenthRoom' as const } : {}),
        // The validator allows empty objectives only with an empty storedSolution (free play).
        storedSolution: objectives.length === 0 ? [] : seed.storedSolution,
        notes: seed.notes,
        ...(seed.guide === undefined ? {} : { guide: seed.guide }),
      };
    });
});

describe('Property 4: Level save/load round trip', () => {
  it('stringify, parse and validate gives an equal Level', () => {
    fc.assert(
      fc.property(levelArb, (level) => {
        const generated = validateLevel(level);
        expect(generated.ok).toBe(true);

        const loaded = validateLevel(JSON.parse(JSON.stringify(level)) as unknown);
        expect(loaded.ok).toBe(true);
        if (loaded.ok) expect(loaded.level).toStrictEqual(level);
      }),
      { numRuns: 300 },
    );
  });

  it('keeps a fixed example equal after a round trip', () => {
    const level: LevelSchema = {
      schemaVersion: 1,
      id: 'level-fixed',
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
      notes: { opening: 'Open.', hint: 'Hint.', solved: 'Done.' },
    };
    const loaded = validateLevel(JSON.parse(JSON.stringify(level)) as unknown);
    expect(loaded).toStrictEqual({ ok: true, level });
  });

  it('keeps span and a roomSumsRooms objective through a round trip', () => {
    const level: LevelSchema = {
      schemaVersion: 1,
      id: 'level-sum',
      name: 'Sum',
      grid: { columns: 3, rows: 2 },
      initialCells: { A1: '4', B1: '7', C1: '9' },
      rooms: [
        { id: 'a', cell: 'A1', position: { col: 0, floor: 0 } },
        { id: 'b', cell: 'B1', position: { col: 1, floor: 0 } },
        { id: 'c', cell: 'C1', position: { col: 2, floor: 0 } },
        { id: 'dining', cell: 'B2', position: { col: 1, floor: 1 }, span: 3 },
      ],
      guests: [{ id: 'g', roomId: 'a', trait: 'hat' }],
      objectives: [{ kind: 'roomSumsRooms', roomId: 'dining', sourceRoomIds: ['a', 'b', 'c'], label: 'Fill it' }],
      storedSolution: [{ cell: 'B2', text: '=SUM(A1:C1)' }],
      notes: { opening: 'Open.', hint: 'Hint.', solved: 'Done.' },
    };
    const loaded = validateLevel(JSON.parse(JSON.stringify(level)) as unknown);
    expect(loaded).toStrictEqual({ ok: true, level });
  });

  it('keeps the optional label and wish fields through a round trip', () => {
    const level: LevelSchema = {
      schemaVersion: 1,
      id: 'level-labels',
      name: 'Labels',
      grid: { columns: 3, rows: 3 },
      initialCells: {},
      rooms: [{ id: 'lobby', cell: 'A1', position: { col: 0, floor: 0 } }],
      guests: [{ id: 'porter', roomId: 'lobby', trait: 'hat', wish: 'Light the lobby!' }],
      objectives: [{ kind: 'roomLit', roomId: 'lobby', label: 'Light the lobby in A1' }],
      storedSolution: [{ cell: 'A1', text: '5' }],
      notes: { opening: 'Open.', hint: 'Hint.', solved: 'Done.' },
    };
    const loaded = validateLevel(JSON.parse(JSON.stringify(level)) as unknown);
    expect(loaded).toStrictEqual({ ok: true, level });
  });
});
