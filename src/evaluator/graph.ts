// Dependency graph (design Component 4). Pure, never throws, bounded work, no recursion.

import { rangeCells } from './range';
import type { CellAddress, Expr } from './types';

/** address -> addresses it reads. */
export type DependencyGraph = Map<CellAddress, CellAddress[]>;

/** Result of walking a graph: an evaluation order and the Cells tied to a cycle. */
export type GraphAnalysis = {
  /** Every node in dependency order: a Cell comes after every Cell it reads. */
  order: CellAddress[];
  /** Cells that sit on a cycle: every Cell that can reach itself by following its dependencies. */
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
 * True when `start` can reach itself by following dependencies. Iterative breadth-first walk; each node is
 * queued at most once, so the work is bounded by nodes + edges. Addresses that are not graph keys are leaves.
 */
function reachesItself(graph: DependencyGraph, start: CellAddress): boolean {
  const seen = new Set<CellAddress>();
  const queue: CellAddress[] = [...(graph.get(start) ?? [])];
  for (let i = 0; i < queue.length; i += 1) {
    const node = queue[i]!;
    if (node === start) return true;
    if (seen.has(node) || !graph.has(node)) continue;
    seen.add(node);
    for (const dep of graph.get(node) ?? []) if (!seen.has(dep)) queue.push(dep);
  }
  return false;
}

/**
 * Iterative three-colour depth-first traversal over `graph`, starting roots in
 * `roots` order (callers pass Grid order so the result is deterministic).
 *
 * - A node's finish position gives `order`.
 * - A node is a cycle member when it can reach itself. A back edge alone is not
 *   enough: in A1 `=SUM(B1:C1)`, B1 `=A1`, C1 `=B1` the walk closes the loop
 *   A1, B1 first, and C1 (on the loop A1, C1, B1) only reaches the finished B1.
 * - Afterwards a node is cycle-affected if it is a cycle member or any of its
 *   dependencies is cycle-affected.
 * - Edges to addresses that are not graph keys are treated as leaves.
 *
 * The traversal pushes each node once and scans each edge once. The member check
 * walks the graph once per node, at most 36 Cells. The explicit stack and queue
 * replace recursion.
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
        }
        continue;
      }

      // All dependencies handled: finish this node.
      stack.pop();
      colour.set(frame.node, BLACK);
      order.push(frame.node);
    }
  }

  for (const node of order) if (reachesItself(graph, node)) cycleMembers.add(node);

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
