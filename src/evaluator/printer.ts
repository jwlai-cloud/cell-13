// Pretty_Printer (design Component 3). Pure and total over Expr.

import type { Expr } from './types';

/** Formats an expression tree back into Cell text: "", "42" or "=A1". */
export function print(expr: Expr): string {
  switch (expr.type) {
    case 'empty':
      return '';
    case 'literal':
      return String(expr.value);
    case 'reference':
      return `=${expr.address}`;
    case 'sum':
      return `=SUM(${expr.from}:${expr.to})`;
  }
}
