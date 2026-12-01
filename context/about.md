# About Dungeon Search

## Maze representation

The maze is a graph: numbered rooms are connected by corridors or doors. Missing connections are walls. The map and each door’s opening probability are known, but its actual status stays hidden until the player reaches an adjacent room.

## What an agent knows

The agent knows the full maze layout, the exit, its current room, and each door’s opening probability. It remembers discovered door statuses, but cannot see an unknown door’s actual outcome. Moving next to a door reveals its status for free; that status stays fixed for the episode. The episode seed is kept separate from the agent’s observations.

The demo’s spectator card shows the true door outcomes for comparison. This information is not available to the agents.

## State representation

An agent needs both its location and what it has learned to choose its next move. For the MDP solver, the decision state is:

```ts
type DecisionState = {
  position: number;
  knowledge: Record<string, 'unknown' | 'open' | 'closed'>;
};
```

For example, `{ position: 10, knowledge: { A: 'closed', B: 'unknown' } }` means the agent is in room 10, knows Door A is closed, and has not discovered Door B. Returning to the same room with new door knowledge can change the best next move. Unknown doors retain their known opening probabilities; observed statuses are remembered for the episode.

The engine provides this broader observation to the playable interface and agents:

```ts
interface Observation {
  readonly maze: Maze; // Known layout and door probabilities
  readonly position: number;
  readonly steps: number;
  readonly complete: boolean;
  readonly knowledge: Readonly<Record<string, 'unknown' | 'open' | 'closed'>>;
  readonly legalActions: readonly ('north' | 'east' | 'south' | 'west')[];
  readonly visited: readonly number[];
}
```

The map stays fixed during an episode. Steps track movement cost, and visited rooms support the display. Hidden door outcomes remain private inside the engine. Human controls and agents use the same observations and movement rules.
