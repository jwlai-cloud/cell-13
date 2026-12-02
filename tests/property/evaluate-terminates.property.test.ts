// Property 1: Evaluation always terminates on a bounded Grid
// **Validates: Requirements 10.4, 17.2**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { evaluate } from '../../src/evaluator/evaluate';
import type { CellAddress, Evaluation_Result, GridShape } from '../../src/evaluator/types';

const MAX_TEXT = 64;
const COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'];

const gridArb: fc.Arbitrary<GridShape> = fc.record({
  columns: fc.integer({ min: 1, max: 6 }),
  rows: fc.integer({ min: 1, max: 6 }),
});

function inGridAddresses(grid: GridShape): CellAddress[] {
  const addresses: CellAddress[] = [];
  for (let row = 1; row <= grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      addresses.push(`${COLUMNS[column]}${row}`);
    }
  }
  return addresses;
}

// Addresses on the full 6x6 board plus a few just outside it, so references
// on a small Grid often point out of range.
const anyAddressArb = fc
  .tuple(fc.constantFrom(...COLUMNS, 'G', 'Z'), fc.integer({ min: 0, max: 8 }))
  .map(([column, row]) => `${column}${row}`);

function referenceTextArb(grid: GridShape): fc.Arbitrary<string> {
  const addresses = inGridAddresses(grid);
  const inGrid = fc.constantFrom(...addresses);
  return fc.oneof(
    // Weighted towards in-grid references so chains and cycles are common.
    { weight: 6, arbitrary: inGrid.map((a) => `=${a}`) },
    { weight: 1, arbitrary: inGrid.map((a) => ` = ${a.toLowerCase()} `) },
    { weight: 1, arbitrary: anyAddressArb.map((a) => `=${a}`) },
    { weight: 1, arbitrary: fc.tuple(inGrid, inGrid).map(([a, b]) => `=${a}${b}`) },
    // SUM over any two in-grid Cells (diagonals are parse errors, rows and columns are ranges).
    { weight: 4, arbitrary: fc.tuple(inGrid, inGrid).map(([a, b]) => `=SUM(${a}:${b})`) },
    { weight: 1, arbitrary: fc.tuple(inGrid, anyAddressArb).map(([a, b]) => `=sum( ${a} : ${b} )`) },
  );
}

const numberTextArb = fc.oneof(
  fc.integer({ min: 0, max: 999 }).map(String),
  fc.integer({ min: -2000, max: 2000 }).map(String),
  fc.constantFrom('13', '007', '1.5', '-0', '1e3'),
);

const arbitraryTextArb = fc.oneof(
  fc.string({ unit: 'binary', maxLength: MAX_TEXT }).map((s) => s.slice(0, MAX_TEXT)),
  fc.string({ unit: fc.constantFrom(...'=ABCDEFabcdef0123456789 +-()#!$:'.split('')), maxLength: MAX_TEXT }),
);

function cellTextArb(grid: GridShape): fc.Arbitrary<string> {
  return fc.oneof(
    { weight: 6, arbitrary: referenceTextArb(grid) },
    { weight: 2, arbitrary: numberTextArb },
    { weight: 2, arbitrary: arbitraryTextArb },
    { weight: 1, arbitrary: fc.constant('') },
  );
}

const scenarioArb = gridArb.chain((grid) => {
  const addresses = inGridAddresses(grid);
  return fc
    .tuple(
      // Each in-grid Cell is either absent from the map or has some text.
      fc.array(fc.option(cellTextArb(grid), { nil: undefined }), {
        minLength: addresses.length,
        maxLength: addresses.length,
      }),
      // Keys outside the Grid must be ignored.
      fc.array(fc.tuple(anyAddressArb, cellTextArb(grid)), { maxLength: 4 }),
    )
    .map(([texts, extras]) => {
      const cellTexts = new Map<CellAddress, string>();
      for (const [address, text] of extras) {
        if (!addresses.includes(address)) cellTexts.set(address, text);
      }
      addresses.forEach((address, i) => {
        const text = texts[i];
        if (text !== undefined) cellTexts.set(address, text);
      });
      return { grid, cellTexts };
    });
});

function assertWellFormed(result: Evaluation_Result, grid: GridShape): void {
  const addresses = inGridAddresses(grid);
  const inGrid = new Set(addresses);

  expect([...result.values.keys()]).toEqual(addresses);
  expect([...result.dependencies.keys()]).toEqual(addresses);

  for (const address of addresses) {
    const value = result.values.get(address);
    expect(Number.isInteger(value)).toBe(true);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThanOrEqual(999);

    const deps = result.dependencies.get(address);
    expect(Array.isArray(deps)).toBe(true);
    expect(deps!.length).toBeLessThanOrEqual(36);
    for (const dep of deps!) expect(inGrid.has(dep)).toBe(true);
  }

  const seen = new Set<CellAddress>();
  for (const diagnostic of result.diagnostics) {
    expect(Object.keys(diagnostic).sort()).toEqual(['address', 'kind', 'reason']);
    expect(inGrid.has(diagnostic.address)).toBe(true);
    expect(['parse', 'range', 'cycle']).toContain(diagnostic.kind);
    expect(typeof diagnostic.reason).toBe('string');
    expect(diagnostic.reason.length).toBeGreaterThan(0);
    // At most one diagnostic per Cell.
    expect(seen.has(diagnostic.address)).toBe(false);
    seen.add(diagnostic.address);
    // A Cell that cannot be worked out reads as 0.
    expect(result.values.get(diagnostic.address)).toBe(0);
  }
}

describe('Property 1: Evaluation always terminates on a bounded Grid', () => {
  it('returns a complete, well-formed result for any Grid up to 6x6 with texts up to 64 characters', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, cellTexts }) => {
        for (const text of cellTexts.values()) expect(text.length).toBeLessThanOrEqual(MAX_TEXT);
        let result: Evaluation_Result | undefined;
        expect(() => {
          result = evaluate(cellTexts, grid);
        }).not.toThrow();
        assertWellFormed(result as Evaluation_Result, grid);
      }),
      { numRuns: 500 },
    );
  });
});
