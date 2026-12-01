import { DEFAULT_MAZE, defineMaze } from '../core/maze';
import { seededRandom } from '../core/random';
import { ACTIONS, edgeKey, neighbor } from '../core/types';
import type { Edge, Maze } from '../core/types';

/** Both presets have a 13-step safe route and a 7-step open shortcut.
 * Only the cost of reaching a closed shortcut changes: 15 vs. 25 total steps. */
function shortcut(expensive: boolean): Maze {
  const size = 8;
  const corridors: Edge[] = [];
  const addWalk = (walk: number[]) => walk.slice(1).forEach((cell, i) => corridors.push([walk[i], cell]));
  addWalk([0, 8, 16, 24, 25, 26, 27, 28, 29, 30, 31, 23, 15, 7]);
  const doorAt = expensive ? 6 : 1;
  for (let a = 0; a < 7; a++) if (a !== doorAt) corridors.push([a, a + 1]);
  const doorEdge: Edge = [doorAt, doorAt + 1];
  // Attach remaining rooms as branches, never adding a new route between existing rooms.
  const seen = new Set(corridors.flatMap(edge => [...edge]));
  const random = seededRandom(expensive ? 9 : 4);
  while (seen.size < size ** 2) {
    const options: Edge[] = [];
    for (const a of seen) for (const action of ACTIONS) {
      const b = neighbor(a, action, size);
      if (b !== null && !seen.has(b) && edgeKey(a, b) !== edgeKey(...doorEdge)) options.push([a, b]);
    }
    const edge = options[Math.floor(random() * options.length)];
    if (!edge) throw new Error('Cannot connect preset rooms.');
    corridors.push(edge); seen.add(edge[1]);
  }
  return defineMaze({ id: expensive ? 'expensive-check' : 'cheap-check', name: expensive ? 'Expensive to check' : 'Cheap to check',
    size, start: 0, exit: 7, corridors, doors: [{ id: 'A', edge: doorEdge, probability: 0.5 }] });
}

export const PRESETS: readonly { maze: Maze; description: string }[] = [
  { maze: shortcut(true), description: 'A failed shortcut requires a long walk back. The safe route takes 13 steps.' },
  { maze: shortcut(false), description: 'The same shortcut benefit, but a closed door costs little to investigate.' },
  { maze: DEFAULT_MAZE, description: 'Leave the 26-step safe route to check uncertain shortcuts. Both open can reduce the route to 18 steps.' },
];

export function withProbabilities(maze: Maze, probabilities: readonly number[]): Maze {
  return defineMaze({ ...maze, doors: maze.doors.map((door, i) => ({ ...door, probability: probabilities[i] ?? door.probability })) });
}
