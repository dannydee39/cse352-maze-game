import { createSession, createSessionWithDoors } from '../core/engine';
import type { Maze } from '../core/types';
import { doorFreeDistance } from './pathfinding';
import { STRATEGIES } from './planner';
import type { StrategyId } from './planner';
import { AgentRun } from './runner';

export interface ExperimentInput { maze: Maze; seed: number; trials: number; threshold: number }
export interface ResultRow {
  strategy: StrategyId;
  meanSteps: number | null;
  meanPlanningMs: number;
  meanInitialPlanningMs: number;
  longTripRate: number;
  completionRate: number;
}
export interface ExperimentResult {
  maze: Maze;
  seed: number;
  trials: number;
  threshold: number;
  longTripThreshold: number;
  configurations: number;
  exact: ResultRow[];
  sampled: ResultRow[];
}

export function enumerateWorlds(maze: Maze): { outcomes: Record<string, boolean>; probability: number }[] {
  if (maze.doors.length > 4) throw new Error('Exact evaluation is limited to four doors.');
  return Array.from({ length: 2 ** maze.doors.length }, (_, mask) => {
    let probability = 1;
    const outcomes: Record<string, boolean> = {};
    maze.doors.forEach((door, i) => {
      const open = Boolean(mask & 1 << i);
      outcomes[door.id] = open;
      probability *= open ? door.probability : 1 - door.probability;
    });
    return { outcomes, probability };
  }).filter(world => world.probability > 0);
}

/** Pure orchestration shared by the browser worker and headless evaluation/tests. */
export function evaluateExperiment({ maze, seed, trials, threshold }: ExperimentInput): ExperimentResult {
  if (!Number.isInteger(trials) || trials < 1 || trials > 1000) throw new Error('Use 1–1000 sampled episodes.');
  const worlds = enumerateWorlds(maze);
  const longTripThreshold = doorFreeDistance(maze);
  const summarize = (strategy: StrategyId, sampled: boolean): ResultRow => {
    let steps = 0, time = 0, initialTime = 0, long = 0, completion = 0;
    const count = sampled ? trials : worlds.length;
    for (let i = 0; i < count; i++) {
      const weight = sampled ? 1 / trials : worlds[i].probability;
      const session = sampled ? createSession(maze, (seed + i) >>> 0) : createSessionWithDoors(maze, worlds[i].outcomes);
      const result = new AgentRun(maze, strategy, threshold, session).finish();
      if (result.observation.complete && !result.error) {
        completion += weight;
        steps += result.observation.steps * weight;
        if (result.observation.steps > longTripThreshold) long += weight;
      }
      time += result.totalPlanningMs * weight;
      initialTime += result.initialPlanningMs * weight;
    }
    return { strategy, meanSteps: completion > 1 - 1e-9 ? steps : null,
      meanPlanningMs: time, meanInitialPlanningMs: initialTime, longTripRate: long, completionRate: completion };
  };
  return { maze, seed, trials, threshold, longTripThreshold, configurations: worlds.length,
    exact: STRATEGIES.map(s => summarize(s.id, false)), sampled: STRATEGIES.map(s => summarize(s.id, true)) };
}
