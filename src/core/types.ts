export type Action = 'north' | 'east' | 'south' | 'west';
export type DoorStatus = 'unknown' | 'open' | 'closed';
export type Edge = readonly [number, number];

export interface Door {
  readonly id: string;
  readonly edge: Edge;
  readonly probability: number;
}

/** Public map: locations and probabilities, never sampled door outcomes. */
export interface Maze {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly start: number;
  readonly exit: number;
  readonly corridors: readonly Edge[];
  readonly doors: readonly Door[];
}

export interface Observation {
  readonly maze: Maze;
  readonly position: number;
  readonly steps: number;
  readonly complete: boolean;
  readonly knowledge: Readonly<Record<string, DoorStatus>>;
  readonly legalActions: readonly Action[];
  readonly visited: readonly number[];
}

export interface MoveResult {
  readonly accepted: boolean;
  readonly observation: Observation;
  readonly revealed: readonly { readonly id: string; readonly status: Exclude<DoorStatus, 'unknown'> }[];
}

/** Human and automated controllers share this boundary. No access to hidden state. */
export interface GameSession {
  getObservation(): Observation;
  step(action: Action): MoveResult;
}

/** Planners depend on public observations, not React or session internals. */
export interface Agent {
  chooseAction(observation: Observation): Action | Promise<Action>;
}

export const ACTIONS: readonly Action[] = ['north', 'east', 'south', 'west'];

export function neighbor(cell: number, action: Action, size: number): number | null {
  const row = Math.floor(cell / size);
  const col = cell % size;
  if (action === 'north') return row > 0 ? cell - size : null;
  if (action === 'east') return col < size - 1 ? cell + 1 : null;
  if (action === 'south') return row < size - 1 ? cell + size : null;
  return col > 0 ? cell - 1 : null;
}

export function edgeKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}
