import type { Action, DoorStatus, GameSession, Maze, MoveResult, Observation } from './types';
import { ACTIONS, edgeKey, neighbor } from './types';
import { seededRandom } from './random';
import { defineMaze } from './maze';

/** Independent of the UI: sampled outcomes live only inside this closure. */
/** Shared episode sampling for engine construction and spectator displays.
 * Keep these outcomes outside every planner's observation. */
export function sampleDoorOutcomes(input: Maze, seed: number): Readonly<Record<string, boolean>> {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('Seed must be an unsigned 32-bit integer.');
  const random = seededRandom(seed);
  return Object.freeze(Object.fromEntries(input.doors.map(door => [door.id, random() < door.probability])));
}

export function createSession(input: Maze, seed: number): GameSession {
  return createSessionWithDoors(input, sampleDoorOutcomes(input, seed));
}

/** Evaluation-only world construction. Controllers still receive observations only. */
export function createSessionWithDoors(input: Maze, outcomes: Readonly<Record<string, boolean>>): GameSession {
  const maze = defineMaze(input);
  if (Object.keys(outcomes).length !== maze.doors.length || maze.doors.some(d => typeof outcomes[d.id] !== 'boolean')) {
    throw new Error('Supply one boolean outcome for every door.');
  }
  const hidden = new Map(maze.doors.map(door => [door.id, outcomes[door.id]]));
  const corridors = new Set(maze.corridors.map(([a, b]) => edgeKey(a, b)));
  const doors = new Map(maze.doors.map(door => [edgeKey(...door.edge), door]));
  const knowledge: Record<string, DoorStatus> = Object.fromEntries(maze.doors.map(d => [d.id, 'unknown']));
  let position = maze.start;
  let steps = 0;
  const visited = new Set([position]);

  function reveal(): MoveResult['revealed'] {
    const results: { id: string; status: 'open' | 'closed' }[] = [];
    for (const door of maze.doors) {
      if (door.edge.includes(position) && knowledge[door.id] === 'unknown') {
        const status = hidden.get(door.id) ? 'open' : 'closed';
        knowledge[door.id] = status;
        results.push({ id: door.id, status });
      }
    }
    return results;
  }

  function legalActions(): Action[] {
    if (position === maze.exit) return [];
    return ACTIONS.filter(action => {
      const next = neighbor(position, action, maze.size);
      if (next === null) return false;
      const key = edgeKey(position, next);
      const door = doors.get(key);
      return corridors.has(key) || (door !== undefined && knowledge[door.id] === 'open');
    });
  }

  function getObservation(): Observation {
    return Object.freeze({ maze, position, steps, complete: position === maze.exit,
      knowledge: Object.freeze({ ...knowledge }), legalActions: Object.freeze(legalActions()),
      visited: Object.freeze([...visited]) });
  }

  reveal();
  return Object.freeze({ getObservation, step(action: Action): MoveResult {
    if (!legalActions().includes(action)) return { accepted: false, observation: getObservation(), revealed: [] };
    position = neighbor(position, action, maze.size)!;
    steps++;
    visited.add(position);
    const revealed = reveal();
    return { accepted: true, observation: getObservation(), revealed };
  } });
}
