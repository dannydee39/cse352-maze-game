import { ACTIONS, edgeKey, neighbor } from './types';
import type { Edge, Maze } from './types';
import { seededRandom } from './random';

/** Copy, validate and freeze the map at the engine boundary. */
export function defineMaze(input: Maze): Maze {
  const { size, start, exit } = input;
  const validCell = (n: number) => Number.isInteger(n) && n >= 0 && n < size * size;
  if (!Number.isInteger(size) || size < 2 || size > 32 || !validCell(start) || !validCell(exit)) {
    throw new Error('Invalid maze dimensions or endpoints.');
  }
  const edges = new Set<string>();
  const freezeEdge = (edge: Edge): Edge => {
    const [a, b] = edge;
    if (!validCell(a) || !validCell(b) || !ACTIONS.some(action => neighbor(a, action, size) === b)) {
      throw new Error('Maze edges must join orthogonally adjacent rooms.');
    }
    const key = edgeKey(a, b);
    if (edges.has(key)) throw new Error('Duplicate maze edge.');
    edges.add(key);
    return Object.freeze([a, b]) as Edge;
  };
  const corridors = Object.freeze(input.corridors.map(freezeEdge));
  const ids = new Set<string>();
  const doors = Object.freeze(input.doors.map(door => {
    if (!door.id || ids.has(door.id) || !Number.isFinite(door.probability) || door.probability < 0 || door.probability > 1) {
      throw new Error('Doors need unique IDs and probabilities between zero and one.');
    }
    ids.add(door.id);
    return Object.freeze({ ...door, edge: freezeEdge(door.edge) });
  }));
  const reached = new Set([start]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const [a, b] of corridors) {
      const next = a === queue[i] ? b : b === queue[i] ? a : null;
      if (next !== null && !reached.has(next)) { reached.add(next); queue.push(next); }
    }
  }
  if (!reached.has(exit)) throw new Error('A door-free route to the exit is required.');
  return Object.freeze({ ...input, corridors, doors });
}

interface CourtyardOptions {
  id: string;
  name: string;
  layoutSeed: number;
  probabilities: readonly [number, number];
}

/** Fixed layout seeds build the library; episode seeds only change door outcomes. */
export function createCourtyard({ id, name, layoutSeed, probabilities }: CourtyardOptions): Maze {
  const size = 8;
  const random = seededRandom(layoutSeed);
  const corridors: Edge[] = [];
  const edges: Edge[] = [];
  for (let a = 0; a < size ** 2; a++) for (const action of ['east', 'south'] as const) {
    const b = neighbor(a, action, size);
    if (b !== null) edges.push([a, b]);
  }
  for (let i = edges.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [edges[i], edges[j]] = [edges[j], edges[i]];
  }
  // A shuffled spanning tree allows useful shortcuts to connect off-route branches.
  // The previous depth-first tree put useful shortcut endpoints on the safe route.
  const parent = Array.from({ length: size ** 2 }, (_, cell) => cell);
  const root = (cell: number) => {
    while (parent[cell] !== cell) cell = parent[cell];
    return cell;
  };
  for (const [a, b] of edges) {
    const first = root(a);
    const second = root(b);
    if (first === second) continue;
    parent[first] = second;
    corridors.push([a, b]);
  }
  // Rank shortcuts by the entrance-to-exit route, not the detour between endpoints.
  const keys = new Set(corridors.map(([a, b]) => edgeKey(a, b)));
  const distances = (from: number, shortcuts: readonly Edge[] = []) => {
    const graph: number[][] = Array.from({ length: size ** 2 }, () => []);
    for (const [a, b] of [...corridors, ...shortcuts]) { graph[a].push(b); graph[b].push(a); }
    const result = Array<number>(size ** 2).fill(Infinity);
    const queue = [from];
    result[from] = 0;
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      for (const next of graph[cell]) {
        if (result[next] === Infinity) { result[next] = result[cell] + 1; queue.push(next); }
      }
    }
    return result;
  };
  const start = 0;
  const exit = size ** 2 - 1;
  const fromStart = distances(start);
  const fromExit = distances(exit);
  const safeCost = fromStart[exit];
  const manhattan = (a: number, b: number) => Math.abs(a % size - b % size)
    + Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const candidates: { edge: Edge; cost: number; approach: number }[] = [];
  for (let a = 0; a < size ** 2; a++) {
    for (const action of ['east', 'south'] as const) {
      const b = neighbor(a, action, size);
      if (b === null || keys.has(edgeKey(a, b))) continue;
      const approach = Math.min(fromStart[a], fromStart[b]);
      const cost = Math.min(fromStart[a] + 1 + fromExit[b], fromStart[b] + 1 + fromExit[a]);
      // Keep both ends outside the entrance area and at least six safe moves away.
      if (approach < 6 || Math.min(manhattan(start, a), manhattan(start, b)) < 4) continue;
      if (safeCost - cost < 4) continue;
      // Any door-free walk via either reveal room must exceed the safe optimum.
      const checkingCost = Math.min(fromStart[a] + fromExit[a], fromStart[b] + fromExit[b]) - safeCost;
      if (checkingCost < 2) continue;
      candidates.push({ edge: [a, b], cost, approach });
    }
  }
  let selected: typeof candidates | null = null;
  let bestCost = Infinity;
  const revealsForFree = (door: Edge, otherOpen: Edge) => {
    const from = distances(start, [otherOpen]);
    const to = distances(exit, [otherOpen]);
    return door.some(cell => from[cell] + to[cell] === from[exit]);
  };
  for (let i = 0; i < candidates.length; i++) for (let j = i + 1; j < candidates.length; j++) {
    const first = candidates[i];
    const second = candidates[j];
    if (first.edge.some(a => second.edge.some(b => manhattan(a, b) < 3))) continue;
    if (revealsForFree(first.edge, second.edge) || revealsForFree(second.edge, first.edge)) continue;
    const cost = distances(start, [first.edge, second.edge])[exit];
    // Neither door may become redundant when the other one is open.
    if (Math.min(first.cost, second.cost) - cost < 2) continue;
    if (cost < bestCost) { bestCost = cost; selected = [first, second]; }
  }
  if (!selected) throw new Error('Courtyard needs two separated shortcuts that require checking.');
  selected.sort((a, b) => a.approach - b.approach);
  const [first, second] = selected.map(candidate => candidate.edge);
  return defineMaze({ id, name, size, start, exit, corridors,
    doors: [{ id: 'A', edge: first, probability: probabilities[0] }, { id: 'B', edge: second, probability: probabilities[1] }] });
}

export const DEFAULT_MAZE = createCourtyard({ id: 'courtyard', name: 'The courtyard', layoutSeed: 99, probabilities: [0.65, 0.4] });
