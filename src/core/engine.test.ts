import { describe, expect, it } from 'vitest';
import { createSession, sampleDoorOutcomes } from './engine';
import { DEFAULT_MAZE, defineMaze } from './maze';
import { ACTIONS, neighbor } from './types';
import type { Action, Maze } from './types';

const fixture = (probability: number): Maze => ({ id: 'test', name: 'test', size: 2, start: 0, exit: 3,
  corridors: [[0, 1], [1, 3], [3, 2]], doors: [{ id: 'A', edge: [0, 2], probability }] });

describe('episode rules', () => {
  it('keeps spectator outcomes separate from agent observations and consistent with reveals', () => {
    const truth = sampleDoorOutcomes(DEFAULT_MAZE, 1);
    const observation = createSession(DEFAULT_MAZE, 1).getObservation();
    expect(Object.keys(truth)).toEqual(['A', 'B']);
    expect(Object.isFrozen(truth)).toBe(true);
    expect(observation.knowledge).toEqual({ A: 'unknown', B: 'unknown' });
    expect(Object.keys(observation)).not.toContain('outcomes');
    for (let seed = 0; seed < 20; seed++) {
      const maze = fixture(0.5);
      const actual = sampleDoorOutcomes(maze, seed).A;
      expect(createSession(maze, seed).getObservation().knowledge.A).toBe(actual ? 'open' : 'closed');
    }
  });
  it('reveals start-adjacent doors, permits open doors and charges only legal moves', () => {
    const game = createSession(fixture(1), 0);
    expect(game.getObservation().knowledge.A).toBe('open');
    expect(game.step('north').accepted).toBe(false);
    expect(game.getObservation().steps).toBe(0);
    expect(game.step('south').observation.position).toBe(2);
    expect(game.getObservation().steps).toBe(1);
  });
  it('blocks closed doors, preserves observations and terminates at the exit', () => {
    const game = createSession(fixture(0), 42);
    expect(game.step('south').accepted).toBe(false);
    game.step('east'); game.step('west');
    expect(game.getObservation().knowledge.A).toBe('closed');
    game.step('east');
    const result = game.step('south');
    expect(result.observation.complete).toBe(true);
    expect(result.observation.steps).toBe(4);
    expect(result.observation.legalActions).toEqual([]);
    expect(game.step('west').accepted).toBe(false);
    expect(game.getObservation().steps).toBe(4);
  });
  it('reveals multiple doors at arrival, remembers them and detaches old snapshots', () => {
    const maze: Maze = { id: 'reveal', name: 'test', size: 3, start: 0, exit: 8,
      corridors: [[0, 1], [0, 3], [3, 6], [6, 7], [7, 8]],
      doors: [{ id: 'A', edge: [1, 2], probability: 1 }, { id: 'B', edge: [1, 4], probability: 0 }] };
    const game = createSession(maze, 1);
    const before = game.getObservation();
    expect(before.knowledge).toEqual({ A: 'unknown', B: 'unknown' });
    const result = game.step('east');
    expect(result.revealed).toEqual([{ id: 'A', status: 'open' }, { id: 'B', status: 'closed' }]);
    expect(before.knowledge.A).toBe('unknown');
    game.step('west'); game.step('east');
    expect(game.getObservation().knowledge).toEqual({ A: 'open', B: 'closed' });
    expect(game.step('east').revealed).toEqual([]);
    expect(Object.keys(game).sort()).toEqual(['getObservation', 'step']);
    expect(Object.isFrozen(result.observation.maze.doors[0].edge)).toBe(true);
  });
  it('allows an independent automated controller to replay deterministically and finish', () => {
    // DFS uses only the public observations and legal actions, never sampled outcomes.
    const play = (seed: number) => {
      const game = createSession(DEFAULT_MAZE, seed);
      const seen = new Set([game.getObservation().position]);
      const backtrack: Action[] = [];
      const opposite: Record<Action, Action> = { north: 'south', south: 'north', east: 'west', west: 'east' };
      const log: unknown[] = [];
      for (let i = 0; i < 256; i++) {
        const observation = game.getObservation();
        log.push(observation);
        if (observation.complete) return log;
        const next = observation.legalActions.find(a => !seen.has(neighbor(observation.position, a, observation.maze.size)!));
        if (next) {
          seen.add(neighbor(observation.position, next, observation.maze.size)!);
          backtrack.push(opposite[next]); game.step(next);
        } else {
          const action = backtrack.pop();
          if (!action) throw new Error('No route to exit');
          game.step(action);
        }
      }
      throw new Error('Controller failed to finish');
    };
    expect(play(353)).toEqual(play(353));
    for (let seed = 0; seed < 20; seed++) expect(play(seed).length).toBeGreaterThan(1);
  });
});

describe('maze validation', () => {
  it('rejects maps with no guaranteed route, duplicate edges or invalid probabilities', () => {
    expect(() => defineMaze({ ...fixture(0.5), corridors: [[0, 1]] })).toThrow('door-free');
    expect(() => defineMaze({ ...fixture(0.5), corridors: [[0, 1], [1, 3], [1, 0]] })).toThrow('Duplicate');
    expect(() => defineMaze(fixture(2))).toThrow('probabilities');
    expect(() => createSession(fixture(0.5), -1)).toThrow('Seed');
  });
  it('never wraps movement across the edge of a row', () => {
    expect(neighbor(7, 'east', 8)).toBeNull();
    expect(neighbor(8, 'west', 8)).toBeNull();
    for (const action of ACTIONS) expect(neighbor(27, action, 8)).not.toBeNull();
  });
});
