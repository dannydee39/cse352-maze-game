import { ACTIONS, edgeKey, neighbor } from '../core/types';
import type { Action, Door, DoorStatus, Maze } from '../core/types';

export type Knowledge = Readonly<Record<string, DoorStatus>>;
export interface Connection { to: number; action: Action; door?: Door }

/** A public map index shared by all planners. No episode outcomes are accepted. */
export function indexMaze(maze: Maze): Connection[][] {
  const corridors = new Set(maze.corridors.map(([a, b]) => edgeKey(a, b)));
  const doors = new Map(maze.doors.map(door => [edgeKey(...door.edge), door]));
  return Array.from({ length: maze.size ** 2 }, (_, cell) => ACTIONS.flatMap(action => {
    const to = neighbor(cell, action, maze.size);
    if (to === null) return [];
    const key = edgeKey(cell, to);
    const door = doors.get(key);
    return corridors.has(key) || door ? [{ to, action, door }] : [];
  }));
}

export function traversable(connection: Connection, knowledge: Knowledge, allowUnknown: (door: Door) => boolean): boolean {
  if (!connection.door) return true;
  const status = knowledge[connection.door.id];
  return status === 'open' || status === 'unknown' && allowUnknown(connection.door);
}

/** Returns shortest paths to stopping events, never expanding beyond one. */
export function eventPaths(graph: Connection[][], start: number, canUse: (edge: Connection) => boolean,
  stop: (cell: number) => boolean): number[][] {
  const queue = [start];
  const paths = new Map<number, number[]>([[start, [start]]]);
  const results: number[][] = [];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    const path = paths.get(cell)!;
    if (stop(cell)) { results.push(path); continue; }
    for (const edge of graph[cell]) {
      if (!paths.has(edge.to) && canUse(edge)) {
        paths.set(edge.to, [...path, edge.to]); queue.push(edge.to);
      }
    }
  }
  return results;
}

export function shortestPath(maze: Maze, start: number, knowledge: Knowledge,
  allowUnknown: (door: Door) => boolean, graph = indexMaze(maze)): number[] {
  const path = eventPaths(graph, start, e => traversable(e, knowledge, allowUnknown), cell => cell === maze.exit)[0];
  if (!path) throw new Error('No route to the exit in the public planning graph.');
  return path;
}

export function pathAction(graph: Connection[][], path: readonly number[]): Action | null {
  return path.length < 2 ? null : graph[path[0]].find(e => e.to === path[1])!.action;
}

export function doorFreeDistance(maze: Maze): number {
  const knowledge = Object.fromEntries(maze.doors.map(d => [d.id, 'closed' as const]));
  return shortestPath(maze, maze.start, knowledge, () => false).length - 1;
}
