// Shared Evaluator types (design Components 1-5). Pure: no DOM or rendering imports.

/** A Cell address such as "A1". Validity is checked against a GridShape at parse time. */
export type CellAddress = string;

/** Grid size. At most 6 columns by 6 rows (36 Cells). */
export type GridShape = { columns: number; rows: number };

/** A per-Cell problem. Diagnostics are returned as data and never thrown. */
export type Diagnostic = {
  address: CellAddress;
  reason: string;
  kind: 'parse' | 'range' | 'cycle';
};

/** Typed expression tree for one Cell's text. */
export type Expr =
  | { type: 'empty' }
  | { type: 'literal'; value: number } // integer 0 to 999
  | { type: 'reference'; address: CellAddress }
  | { type: 'sum'; from: CellAddress; to: CellAddress }; // normalised: from <= to, one row or one column

/** The result of evaluating the whole Grid once. */
export type Evaluation_Result = {
  values: Map<CellAddress, number>;
  dependencies: Map<CellAddress, CellAddress[]>;
  diagnostics: Diagnostic[];
  /** Cells that lie on a circular reference themselves (not mere dependants), in Grid reading order. */
  cycleMembers: CellAddress[];
};
