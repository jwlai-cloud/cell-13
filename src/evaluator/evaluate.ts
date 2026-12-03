// Evaluator (design Component 5). Pure, never throws, bounded work, no recursion.
//
// Decisions (task 3.5):
// - Grid: `columns` and `rows` must be positive integers and are capped at 6, so
//   at most 36 Cells are ever evaluated. An invalid Grid size gives an empty result.
// - cellTexts keys: only the exact upper-case in-grid addresses ("A1".."F6") are
//   read. Any other key (outside the Grid, lower case, junk) is ignored and has
//   no entry in the result.
// - Every in-grid Cell has an entry in `values` and `dependencies`, including
//   Cells absent from cellTexts (treated as empty text, value 0).
// - Parse and range diagnostics: the Cell gets value 0 and no dependencies.
//   Its dependants read that 0 like any other value and get NO diagnostic of
//   their own. Error propagation (#REF! bricking a door) belongs to Spec 2.
// - Cycle diagnostics: every Cell on a cycle and every Cell that transitively
//   reads one gets one `kind: 'cycle'` diagnostic and value 0.
// - Order: `values`, `dependencies` and `diagnostics` follow Grid reading order
//   (row 1 A..F, then row 2, ...), so the result does not depend on the
//   insertion order of cellTexts.
// - Bounds: each Cell resolves its direct references once, at most 36 of them
//   (MAX_HOPS_PER_CELL), reading values already computed in dependency order.

import { analyseGraph, buildGraph } from './graph';
import { parse } from './parser';
import type { CellAddress, Diagnostic, Evaluation_Result, Expr, GridShape } from './types';

const MAX_SIDE = 6;
const MAX_HOPS_PER_CELL = 36;
const MAX_VALUE = 999;

function side(n: unknown): number {
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? Math.min(n, MAX_SIDE) : 0;
}

/** In-grid addresses in reading order: A1, B1, ..., A2, B2, ... */
function gridAddresses(grid: GridShape): CellAddress[] {
  const addresses: CellAddress[] = [];
  for (let row = 1; row <= grid.rows; row += 1) {
    for (let column = 0; column < grid.columns; column += 1) {
      addresses.push(`${String.fromCharCode(65 + column)}${row}`);
    }
  }
  return addresses;
}

function cycleReason(address: CellAddress, onCycle: boolean): string {
  return onCycle
    ? `${address} is part of a circular reference, so it cannot be worked out`
    : `${address} depends on a circular reference, so it cannot be worked out`;
}

/** Evaluates the whole Grid once. Never throws. */
export function evaluate(cellTexts: Map<CellAddress, string>, grid: GridShape): Evaluation_Result {
  const shape: GridShape = { columns: side(grid?.columns), rows: side(grid?.rows) };
  const addresses = gridAddresses(shape);
  const texts = cellTexts instanceof Map ? cellTexts : new Map<CellAddress, string>();

  const exprs = new Map<CellAddress, Expr>();
  const parseDiagnostics = new Map<CellAddress, Diagnostic>();
  for (const address of addresses) {
    const outcome = parse(texts.get(address) ?? '', shape, address);
    if (outcome.ok) {
      exprs.set(address, outcome.expr);
    } else {
      exprs.set(address, { type: 'empty' });
      parseDiagnostics.set(address, outcome.diagnostic);
    }
  }

  const graph = buildGraph(exprs);
  const { order, cycleMembers, cycleAffected } = analyseGraph(graph, addresses);

  const computed = new Map<CellAddress, number>();
  for (const address of order) {
    if (cycleAffected.has(address)) {
      computed.set(address, 0);
      continue;
    }
    const expr = exprs.get(address);
    // Dependencies come earlier in `order`, so each is one lookup.
    const deps = (graph.get(address) ?? []).slice(0, MAX_HOPS_PER_CELL);
    switch (expr?.type) {
      case 'literal':
        computed.set(address, expr.value);
        break;
      case 'reference':
        computed.set(address, deps.length > 0 ? (computed.get(deps[0]!) ?? 0) : 0);
        break;
      case 'sum': {
        let total = 0;
        for (const dep of deps) total += computed.get(dep) ?? 0;
        computed.set(address, Math.min(MAX_VALUE, total));
        break;
      }
      default:
        computed.set(address, 0);
    }
  }

  const values = new Map<CellAddress, number>();
  const dependencies = new Map<CellAddress, CellAddress[]>();
  const diagnostics: Diagnostic[] = [];
  const members: CellAddress[] = [];
  for (const address of addresses) {
    if (cycleMembers.has(address)) members.push(address);
    values.set(address, computed.get(address) ?? 0);
    dependencies.set(address, [...(graph.get(address) ?? [])]);
    const parseDiagnostic = parseDiagnostics.get(address);
    if (parseDiagnostic !== undefined) {
      diagnostics.push(parseDiagnostic);
    } else if (cycleAffected.has(address)) {
      diagnostics.push({
        address,
        kind: 'cycle',
        reason: cycleReason(address, cycleMembers.has(address)),
      });
    }
  }

  return { values, dependencies, diagnostics, cycleMembers: members };
}
