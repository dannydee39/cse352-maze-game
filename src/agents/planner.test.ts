import { describe, expect, it } from 'vitest';
import { createSession, createSessionWithDoors } from '../core/engine';
import type { Maze } from '../core/types';
import { DEFAULT_MAZE } from '../core/maze';
import { createPlanner, MdpSolver, STRATEGIES } from './planner';
import { doorFreeDistance, indexMaze, shortestPath } from './pathfinding';
import { PRESETS, withProbabilities } from '../core/presets';
import { enumerateWorlds, evaluateExperiment } from './evaluation';
import { AgentRun } from './runner';

function atShortcutJunction(maze: Maze, seed = 1) {
  const session = createSession(maze, seed);
  for (let step = 0; step < 4; step++) session.step('south');
  return session.getObservation();
}

describe('minimal shortcut maps', () => {
  it('spans all eight rows and columns using only the approach and two useful routes', () => {
    for (const [index, { maze }] of PRESETS.slice(0, 2).entries()) {
      const graph = indexMaze(maze);
      const rooms = graph.flatMap((connections, cell) => connections.length ? [cell] : []);
      expect(maze.size).toBe(8);
      expect(rooms).toHaveLength(24);
      expect(new Set(rooms.map(cell => Math.floor(cell / maze.size))).size).toBe(8);
      expect(new Set(rooms.map(cell => cell % maze.size)).size).toBe(8);
      expect(graph[maze.start]).toHaveLength(1);
      expect(graph[32]).toHaveLength(3);
      expect(rooms.every(cell => cell === maze.start || cell === 32 || graph[cell].length === 2)).toBe(true);
      expect(doorFreeDistance(maze)).toBe(17);
      for (const open of [false, true]) {
        const result = new AgentRun(maze, 'optimistic', 0.7, createSessionWithDoors(maze, { A: open })).finish();
        expect(result.error).toBeNull();
        expect(result.observation.complete).toBe(true);
        expect(result.observation.steps).toBe(open ? 11 : index === 0 ? 29 : 19);
      }
    }
  });
});

describe.each(PRESETS.filter(({ maze }) => maze.id.startsWith('courtyard')))('$maze.name shortcuts', ({ maze }) => {
  const manhattan = (a: number, b: number) => Math.abs(a % maze.size - b % maze.size)
    + Math.abs(Math.floor(a / maze.size) - Math.floor(b / maze.size));

  it('keeps doors beyond the entrance area and separated from one another', () => {
    for (const door of maze.doors) for (const cell of door.edge) {
      expect(doorFreeDistance({ ...maze, exit: cell })).toBeGreaterThanOrEqual(6);
      expect(manhattan(maze.start, cell)).toBeGreaterThanOrEqual(4);
    }
    for (const a of maze.doors[0].edge) for (const b of maze.doors[1].edge) {
      expect(manhattan(a, b)).toBeGreaterThanOrEqual(3);
    }
  });

  it('makes each open door useful on its own and when the other door is open', () => {
    const cost = (a: boolean, b: boolean) => shortestPath(maze, maze.start,
      { A: a ? 'open' : 'closed', B: b ? 'open' : 'closed' }, () => false).length - 1;
    const closed = cost(false, false);
    const onlyA = cost(true, false);
    const onlyB = cost(false, true);
    const both = cost(true, true);
    if (maze.id === 'courtyard') expect([closed, onlyA, onlyB, both]).toEqual([26, 20, 20, 18]);
    expect(maze.size).toBe(8);
    expect(indexMaze(maze).every(connections => connections.length > 0)).toBe(true);
    expect(onlyA).toBeLessThanOrEqual(closed - 4);
    expect(onlyB).toBeLessThanOrEqual(closed - 4);
    expect(both).toBeLessThanOrEqual(Math.min(onlyA, onlyB) - 2);
  });

  it('requires a detour to reveal either door, even after the other opens', () => {
    for (const door of maze.doors) for (const otherOpen of [false, true]) {
      const other = maze.doors.find(candidate => candidate.id !== door.id)!;
      const available = { ...maze, corridors: [...maze.corridors, ...(otherOpen ? [other.edge] : [])], doors: [door] };
      const safeCost = doorFreeDistance(available);
      // Distance through a reveal room excludes that room from every optimal safe route.
      for (const cell of door.edge) {
        const viaDoor = doorFreeDistance({ ...available, exit: cell })
          + doorFreeDistance({ ...available, start: cell });
        expect(viaDoor).toBeGreaterThanOrEqual(safeCost + 2);
      }
    }
    const run = new AgentRun(maze, 'cautious', 0.7, createSession(maze, 1)).finish();
    expect(run.observation.steps).toBe(doorFreeDistance(maze));
    expect(run.observation.knowledge).toEqual({ A: 'unknown', B: 'unknown' });
  });

  it('makes considering uncertain doors better in expectation than ignoring them', () => {
    const report = evaluateExperiment({ maze, seed: 1, trials: 1, threshold: 0.7 });
    const means = Object.fromEntries(report.exact.map(row => [row.strategy, row.meanSteps]));
    expect(means.cautious).toBeCloseTo(doorFreeDistance(maze));
    if (maze.id === 'courtyard') {
      expect(means.mdp).toBeCloseTo(23.5);
      expect(means.optimistic).toBeCloseTo(30.9);
    }
    expect(new MdpSolver(maze).expectedInitialCost()).toBeLessThan(doorFreeDistance(maze));
  });
});

describe('exact MDP decisions', () => {
  it('recovers BFS distance without doors', () => {
    const maze = { ...DEFAULT_MAZE, doors: [] };
    expect(new MdpSolver(maze).expectedInitialCost()).toBe(doorFreeDistance(maze));
  });
  it('weighs identical shortcut benefits against different checking costs', () => {
    const expensive = PRESETS[0].maze;
    const cheap = PRESETS[1].maze;
    expect(doorFreeDistance(expensive)).toBe(17);
    expect(doorFreeDistance(cheap)).toBe(17);
    expect(new MdpSolver(expensive).expectedInitialCost()).toBe(17);
    expect(new MdpSolver(cheap).expectedInitialCost()).toBeCloseTo(15);
    const highProbability = withProbabilities(expensive, [0.8]);
    expect(new MdpSolver(highProbability).expectedInitialCost()).toBeCloseTo(14.6);
    expect(createPlanner(expensive, 'mdp').plan(atShortcutJunction(expensive)).action).toBe('south');
    expect(createPlanner(expensive, 'mdp').plan(atShortcutJunction(expensive)).intention).toBe('Follow a known route to the exit');
    expect(createPlanner(highProbability, 'mdp').plan(atShortcutJunction(highProbability)).action).toBe('east');
  });
  it('averages free initial observations and joint reveals without resampling', () => {
    const maze: Maze = { id: 'joint', name: 'joint', size: 3, start: 0, exit: 8,
      corridors: [[0, 3], [3, 6], [6, 7], [7, 8], [1, 2], [2, 5], [5, 8]],
      doors: [{ id: 'A', edge: [0, 1], probability: 0.6 }, { id: 'B', edge: [3, 4], probability: 0.2 }] };
    const report = evaluateExperiment({ maze, seed: 353, trials: 5, threshold: 0.7 });
    expect(report.exact.find(r => r.strategy === 'mdp')!.meanSteps).toBeCloseTo(new MdpSolver(maze).expectedInitialCost());
  });
});

describe('paired policy evaluation', () => {
  it('matches MDP predicted cost to exhaustive execution for presets and extreme probabilities', () => {
    for (const preset of PRESETS) for (const p of [0, 0.2, 0.5, 0.8, 1]) {
      const maze = withProbabilities(preset.maze, preset.maze.doors.map(() => p));
      const report = evaluateExperiment({ maze, seed: 353, trials: 3, threshold: 0.7 });
      const optimal = report.exact.find(r => r.strategy === 'mdp')!;
      expect(optimal.meanSteps).toBeCloseTo(new MdpSolver(maze).expectedInitialCost(), 8);
      for (const row of report.exact) {
        expect(row.completionRate).toBeCloseTo(1);
        expect(optimal.meanSteps!).toBeLessThanOrEqual(row.meanSteps! + 1e-8);
      }
    }
  });
  it('implements distinct cautious, optimistic and threshold policies', () => {
    const maze = withProbabilities(PRESETS[0].maze, [0.5]);
    const observation = atShortcutJunction(maze, 0);
    expect(createPlanner(maze, 'cautious').chooseAction(observation)).toBe('south');
    expect(createPlanner(maze, 'optimistic').chooseAction(observation)).toBe('east');
    expect(createPlanner(maze, 'threshold', 0.7).chooseAction(observation)).toBe('south');
    expect(createPlanner(maze, 'threshold', 0.3).chooseAction(observation)).toBe('east');
  });
  it('runs every strategy legally on the same worlds and reproduces seeded step counts', () => {
    for (const { maze } of PRESETS) {
      expect(enumerateWorlds(maze).reduce((sum, w) => sum + w.probability, 0)).toBeCloseTo(1);
      for (const strategy of STRATEGIES) for (let seed = 0; seed < 10; seed++) {
        const play = () => new AgentRun(maze, strategy.id, 0.7, createSession(maze, seed)).finish();
        const result = play();
        expect(result.error).toBeNull();
        expect(result.observation.complete).toBe(true);
        expect(result.observation.steps).toBe(play().observation.steps);
      }
    }
  });
  it('rejects incomplete explicit worlds without changing the agent observation contract', () => {
    expect(() => createSessionWithDoors(DEFAULT_MAZE, {})).toThrow('every door');
    const session = createSessionWithDoors(DEFAULT_MAZE, { A: true, B: false });
    expect(Object.keys(session.getObservation())).not.toContain('outcomes');
    expect(Object.keys(session)).toEqual(['getObservation', 'step']);
  });
});
