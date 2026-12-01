import type { GameSession, Maze, Observation } from '../core/types';
import { createPlanner } from './planner';
import type { Decision, Planner, StrategyId } from './planner';

export interface RunView {
  observation: Observation;
  decision: Decision;
  initialPlanningMs: number;
  totalPlanningMs: number;
  error: string | null;
}

/** Controller timing excludes rendering, animation delays, and session movement. */
export class AgentRun {
  private readonly planner: Planner;
  private observation: Observation;
  private decision!: Decision;
  private totalPlanningMs = 0;
  private initialPlanningMs = 0;
  private error: string | null = null;
  constructor(maze: Maze, strategy: StrategyId, threshold: number, private readonly session: GameSession) {
    const start = performance.now();
    this.planner = createPlanner(maze, strategy, threshold);
    this.totalPlanningMs = performance.now() - start;
    this.observation = session.getObservation();
    this.plan();
    this.initialPlanningMs = this.totalPlanningMs;
  }
  private plan() {
    const start = performance.now();
    this.decision = this.planner.plan(this.observation);
    this.totalPlanningMs += performance.now() - start;
  }
  advance(): void {
    if (this.observation.complete || this.error) return;
    if (this.observation.steps >= 4096) { this.error = 'Movement watchdog reached; this run failed.'; return; }
    const action = this.decision.action;
    if (!action || !this.observation.legalActions.includes(action)) {
      this.error = 'Planner returned an illegal move; this run failed.'; return;
    }
    const result = this.session.step(action);
    if (!result.accepted) { this.error = 'The engine rejected the planned move.'; return; }
    this.observation = result.observation;
    this.plan();
  }
  view(): RunView {
    return { observation: this.observation, decision: this.decision, initialPlanningMs: this.initialPlanningMs,
      totalPlanningMs: this.totalPlanningMs, error: this.error };
  }
  finish(): RunView {
    while (!this.observation.complete && !this.error) this.advance();
    return this.view();
  }
}
