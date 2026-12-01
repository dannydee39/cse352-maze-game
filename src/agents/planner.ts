import type { Agent, Door, Maze, Observation } from '../core/types';
import { eventPaths, indexMaze, pathAction, shortestPath, traversable } from './pathfinding';
import type { Knowledge } from './pathfinding';

export const STRATEGIES = [
  { id: 'cautious', name: 'Cautious' },
  { id: 'optimistic', name: 'Optimistic BFS' },
  { id: 'threshold', name: 'Probability threshold' },
  { id: 'mdp', name: 'Expected-cost MDP' },
] as const;
export type StrategyId = typeof STRATEGIES[number]['id'];
export type BfsStrategyId = Exclude<StrategyId, 'mdp'>;
export interface Decision {
  action: ReturnType<typeof pathAction>;
  path: readonly number[];
  intention: string;
  reason: string;
  expectedSteps: number | null;
}
export interface Planner extends Agent { plan(observation: Observation): Decision }
interface Solution { value: number; path: number[] }

/** Exact stochastic shortest-path planning, compressed between discoveries. */
export class MdpSolver {
  private readonly graph;
  private readonly cache = new Map<string, Solution>();
  constructor(private readonly maze: Maze) { this.graph = indexMaze(maze); }

  private unknownAt(cell: number, knowledge: Knowledge): Door[] {
    return this.maze.doors.filter(d => d.edge.includes(cell) && knowledge[d.id] === 'unknown');
  }

  private afterReveal(cell: number, knowledge: Knowledge): number {
    const doors = this.unknownAt(cell, knowledge);
    const branches = (i: number, next: Knowledge, probability: number): number => {
      if (probability === 0) return 0;
      if (i === doors.length) return probability * this.solve(cell, next).value;
      const door = doors[i];
      return branches(i + 1, { ...next, [door.id]: 'open' }, probability * door.probability)
        + branches(i + 1, { ...next, [door.id]: 'closed' }, probability * (1 - door.probability));
    };
    return branches(0, knowledge, 1);
  }

  /** Position must already include all free adjacent-door observations. */
  solve(position: number, knowledge: Knowledge): Solution {
    if (position === this.maze.exit) return { value: 0, path: [position] };
    if (this.unknownAt(position, knowledge).length) throw new Error('Normalize observations before planning.');
    const key = `${position}|${this.maze.doors.map(d => knowledge[d.id]).join(',')}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const candidates = eventPaths(this.graph, position, e => traversable(e, knowledge, () => false),
      cell => cell === this.maze.exit || this.unknownAt(cell, knowledge).length > 0);
    let best: Solution | undefined;
    for (const path of candidates) {
      const cell = path[path.length - 1];
      const value = path.length - 1 + (cell === this.maze.exit ? 0 : this.afterReveal(cell, knowledge));
      if (!best || value < best.value - 1e-10) best = { value, path };
    }
    if (!best) throw new Error('No reachable discovery or exit.');
    this.cache.set(key, best);
    return best;
  }

  expectedInitialCost(): number {
    return this.afterReveal(this.maze.start, Object.fromEntries(this.maze.doors.map(d => [d.id, 'unknown'])));
  }
}

export function createPlanner(maze: Maze, strategy: StrategyId, threshold = 0.7): Planner {
  const graph = indexMaze(maze);
  const solver = strategy === 'mdp' ? new MdpSolver(maze) : null;
  const plan = (observation: Observation): Decision => {
    if (observation.complete) return { action: null, path: [observation.position], intention: 'Exit reached',
      reason: 'This agent has finished. The other agents can continue.', expectedSteps: strategy === 'mdp' ? 0 : null };
    const solution = solver?.solve(observation.position, observation.knowledge);
    const path = solution?.path ?? shortestPath(maze, observation.position, observation.knowledge,
      d => strategy === 'optimistic' || strategy === 'threshold' && d.probability >= threshold, graph);
    const destination = path[path.length - 1];
    const reveal = destination === maze.exit ? []
      : maze.doors.filter(d => d.edge.includes(destination) && observation.knowledge[d.id] === 'unknown');
    const assumedDoor = path.slice(1).flatMap((cell, i) => {
      const d = graph[path[i]].find(e => e.to === cell)?.door;
      return d && observation.knowledge[d.id] === 'unknown' ? [d] : [];
    })[0];
    const intention = reveal.length ? `Investigate Door ${reveal.map(d => d.id).join(' / ')}`
      : assumedDoor ? `Approach Door ${assumedDoor.id}` : 'Follow a known route to the exit';
    const reason = strategy === 'mdp' ? 'Lowest expected movement cost, including possible discoveries and backtracking.'
      : strategy === 'optimistic' ? 'Shortest route assuming every unknown door is open.'
      : strategy === 'threshold' ? `Shortest route allowing unknown doors with at least ${Math.round(threshold * 100)}% opening probability.`
      : 'Shortest route using only regular corridors and doors already known to be open.';
    return { action: pathAction(graph, path), path, intention, reason, expectedSteps: solution?.value ?? null };
  };
  return { plan, chooseAction(observation) {
    const action = plan(observation).action;
    if (!action) throw new Error('A completed agent has no next action.');
    return action;
  } };
}
