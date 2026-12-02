// Dependency graph (design Component 4). Pure, never throws, bounded work, no recursion.

import { rangeCells } from './range';
import type { CellAddress, Expr } from './types';

/** address -> addresses it reads. */
export type DependencyGraph = Map<CellAddress, CellAddress[]>;

/** Result of walking a graph: an evaluation order and the Cells tied to a cycle. */
export type GraphAnalysis = {
  /** Every node in dependency order: a Cell comes after every Cell it reads. */
  order: CellAddress[];
  /** Cells that sit on a cycle. */
  cycleMembers: Set<CellAddress>;
  /** Cells that sit on a cycle or read (directly or transitively) a Cell on a cycle. */
  cycleAffected: Set<CellAddress>;
};

/**
 * Builds the dependency graph. A `reference` contributes one edge; `literal` and
 * `empty` contribute none. Every key of `exprs` gets an entry, in the same order.
 */
export function buildGraph(exprs: Map<CellAddress, Expr>): DependencyGraph {
  const graph: DependencyGraph = new Map();
  for (const [address, expr] of exprs) {
    switch (expr.type) {
      case 'reference':
        graph.set(address, [expr.address]);
        break;
      case 'sum':
        graph.set(address, rangeCells(expr.from, expr.to));
        break;
      default:
        graph.set(address, []);
    }
  }
  return graph;
}

const WHITE = 0; // unvisited
const GREY = 1; // in progress (on the DFS stack)
const BLACK = 2; // done

type Frame = { node: CellAddress; next: number };

/**
 * Iterative three-colour depth-first traversal over `graph`, starting roots in
 * `roots` order (callers pass Grid order so the result is deterministic).
 *
 * - A back edge to a GREY node marks every node on the stack from that node to
 *   the top as a cycle member.
 * - A node's finish position gives `order`. Afterwards a node is cycle-affected
 *   if it is a cycle member or any of its dependencies is cycle-affected.
 * - Edges to addresses that are not graph keys are treated as leaves.
 *
 * Each node is pushed once and each edge is scanned once, so the work is
 * bounded by nodes + edges. The explicit stack replaces recursion.
 */
export function analyseGraph(graph: DependencyGraph, roots: CellAddress[]): GraphAnalysis {
  const colour = new Map<CellAddress, number>();
  const order: CellAddress[] = [];
  const cycleMembers = new Set<CellAddress>();
  const cycleAffected = new Set<CellAddress>();

  for (const root of roots) {
    if (!graph.has(root) || (colour.get(root) ?? WHITE) !== WHITE) continue;

    const stack: Frame[] = [{ node: root, next: 0 }];
    colour.set(root, GREY);

    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const deps = graph.get(frame.node) ?? [];

      if (frame.next < deps.length) {
        const dep = deps[frame.next]!;
        frame.next += 1;
        if (!graph.has(dep)) continue; // outside the graph: a leaf
        const depColour = colour.get(dep) ?? WHITE;
        if (depColour === WHITE) {
          colour.set(dep, GREY);
          stack.push({ node: dep, next: 0 });
        } else if (depColour === GREY) {
          // Back edge: dep .. top of stack form a cycle.
          for (let i = stack.length - 1; i >= 0; i -= 1) {
            const onStack = stack[i]!.node;
            cycleMembers.add(onStack);
            if (onStack === dep) break;
          }
        }
        continue;
      }

      // All dependencies handled: finish this node.
      stack.pop();
      colour.set(frame.node, BLACK);
      order.push(frame.node);
    }
  }

  // Taint pass. A node that is not on a cycle finished after every node it
  // reads, so one pass over `order` reaches every transitive dependant.
  for (const member of cycleMembers) cycleAffected.add(member);
  for (const node of order) {
    if (cycleAffected.has(node)) continue;
    const deps = graph.get(node) ?? [];
    if (deps.some((dep) => cycleAffected.has(dep))) cycleAffected.add(node);
  }

  return { order, cycleMembers, cycleAffected };
}
