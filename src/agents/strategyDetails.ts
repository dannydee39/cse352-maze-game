import type { StrategyId } from './planner';

/** Presentation copy stays separate from the planning rules. */
export const STRATEGY_DETAILS: Record<StrategyId, { title: string; description: string }> = {
  cautious: { title: 'Cautious BFS', description: 'Take known routes. Avoid uncertain doors.' },
  optimistic: { title: 'Optimistic BFS', description: 'Take the shortest route, assuming doors are open.' },
  threshold: { title: 'Probability-threshold BFS', description: 'Try a door only when its opening odds meet the threshold.' },
  mdp: { title: 'Belief-state MDP', description: 'Weigh shortcuts against the cost of backtracking.' },
};
