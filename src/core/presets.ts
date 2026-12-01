import { createCourtyard, DEFAULT_MAZE, defineMaze } from './maze';
import type { Edge, Maze } from './types';

/** Both presets span 8×8 with a shared four-step approach to the decision.
 * Safe/open routes cost 17/11 steps; failed checks cost 19 vs. 29 steps. */
function shortcut(expensive: boolean): Maze {
  const size = 8;
  const corridors: Edge[] = [];
  const addWalk = (walk: number[]) => walk.slice(1).forEach((cell, i) => corridors.push([walk[i], cell]));
  addWalk([0, 8, 16, 24, 32]);
  addWalk([32, 40, 48, 56, 57, 58, 59, 60, 61, 62, 63, 55, 47, 39]);
  const doorAt = expensive ? 38 : 33;
  for (let a = 32; a < 39; a++) if (a !== doorAt) corridors.push([a, a + 1]);
  const doorEdge: Edge = [doorAt, doorAt + 1];
  // Keep only the safe route and shortcut. Unused grid positions have no edges.
  return defineMaze({ id: expensive ? 'expensive-check' : 'cheap-check', name: expensive ? 'Expensive to check' : 'Cheap to check',
    size, start: 0, exit: 39, corridors, doors: [{ id: 'A', edge: doorEdge, probability: 0.5 }] });
}

export const PRESETS: readonly { maze: Maze; description: string }[] = [
  { maze: shortcut(true), description: 'A failed shortcut requires a long walk back. The safe route takes 17 steps.' },
  { maze: shortcut(false), description: 'The same shortcut benefit, but a closed door costs little to investigate.' },
  { maze: DEFAULT_MAZE, description: 'Leave the 26-step safe route to check uncertain shortcuts. Both open can reduce the route to 18 steps.' },
  { maze: createCourtyard({ id: 'courtyard-2', name: 'Courtyard 2', layoutSeed: 4539, probabilities: [0.8, 0.3] }),
    description: 'A winding 32-step safe route, a likely early shortcut, and a risky later shortcut. Both open reduce the route to 16 steps.' },
  { maze: createCourtyard({ id: 'courtyard-3', name: 'Courtyard 3', layoutSeed: 9121, probabilities: [0.35, 0.75] }),
    description: 'A 24-step safe route with a risky first shortcut and a more reliable, more valuable second shortcut. Both open reduce the route to 14 steps.' },
];

export function withProbabilities(maze: Maze, probabilities: readonly number[]): Maze {
  return defineMaze({ ...maze, doors: maze.doors.map((door, i) => ({ ...door, probability: probabilities[i] ?? door.probability })) });
}
