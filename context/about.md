# About this project

This project began as a dungeon crawler where an agent would collect keys, unlock corridors, and find an exit. Keys would make backtracking meaningful because returning to a room with a key could open up a new route. I also wanted to visualize different search algorithms tackling the same dungeon.

As I refined the idea, I became more interested in how an agent should handle uncertainty. I considered risky shortcuts, slippery crossings, and unreliable lifts. Those designs led to a more specific question. When should an agent spend time investigating a possible shortcut, knowing it might have to turn back?

The game became an 8×8 grid maze inspired by the Canadian Traveller Problem. The agent knows the layout and the probability that each special door is open. Each door’s status is sampled once per run and stays fixed, but the agent discovers it only upon reaching an adjacent cell. A route that avoids every door guarantees that the exit is reachable. Each move costs one step, and the objective is to minimize expected steps to the exit.

I initially considered an exact decision tree that would branch over possible door discoveries. The final solver uses a **belief-state Markov decision process**, or belief-state MDP. Its state records the agent’s position and its knowledge of the doors. An unknown door has a probability of being open. Once observed, its status becomes known. The solver uses that information to evaluate future choices and adapt its route after each discovery.

The result preserves the original interest in search and backtracking while giving them a clear purpose. Walking toward a door can reveal information that changes the best route. The visualization lets viewers watch those discoveries happen and see how the agent’s decisions respond.

## Question and takeaway

The map is known; door outcomes are hidden. Which strategy reaches the exit in the fewest expected steps?

A door's opening probability is only part of the decision. The cost of checking it and backtracking matters too.

## Maze representation

Each 8×8 maze is a graph: numbered rooms are connected by corridors or doors. Missing connections are walls. Each move costs one step, and a door-free route always exists. Doors are sampled independently and stay fixed for an episode.

## What an agent knows

The agent knows the full maze layout, the exit, its current room, and each door's opening probability. Moving next to a door reveals its status for free. Observed statuses are remembered; unknown doors retain their stated probabilities. The episode seed and spectator outcomes are kept separate from agent observations.

## State representation

An agent needs both its location and what it has learned to choose its next move. For the MDP solver, the decision state is:

```ts
type DecisionState = {
  position: number;
  knowledge: Record<string, 'unknown' | 'open' | 'closed'>;
};
```

For example, `{ position: 10, knowledge: { A: 'closed', B: 'unknown' } }` means the agent is in room 10, knows Door A is closed, and has not discovered Door B. Returning to the same room with new knowledge can change the best next move.

## Strategies and solver

- Cautious BFS avoids unknown doors.
- Optimistic BFS assumes unknown doors are open.
- Probability-threshold BFS tries doors whose odds meet a cutoff.
- The belief-state MDP minimizes expected total steps.

The MDP uses exact dynamic programming with memoization, and BFS between discoveries. It compares travel cost plus the probability-weighted cost of continuing after each possible discovery:

`Check cost = travel to door + p × remaining if open + (1 − p) × remaining if closed`

## Implementation tweaks and tradeoffs

- **A probability cutoff.** At a 70% cutoff, rejecting a 50% door helps on Expensive to check: 17 expected steps versus optimistic BFS's 20. The same cutoff hurts on Cheap to check: 17 versus 15. Probability alone misses the cost of a failed check.
- **Doors worth investigating.** Earlier layouts revealed doors along the safe route or offered little shortcut benefit. Moving useful doors off that route made information gathering a real choice. These curated layouts expose the tradeoff; broader claims would need a larger maze benchmark.
- **Search between discoveries.** BFS finds paths to the next reveal or exit. Recursing only at discoveries avoids corridor cycles; caching room-and-knowledge states reuses solved decisions. The cost is extra memory, and more doors still grow the state space exponentially.
- **Experiments in a Web Worker.** Batch evaluation runs off the interface thread, keeping controls responsive. This adds message passing and cancellation logic: changing the setup must stop old work so results from different configurations never get mixed.

## One result

The courtyard, A 65%, B 40%, threshold 70%:

| Strategy | Exact expected steps |
| --- | ---: |
| Cautious BFS | 26.00 |
| Optimistic BFS | 30.90 |
| Threshold BFS | 26.00 |
| Belief-state MDP | 23.50 |

Accounting for discovery and backtracking saves steps in expectation. The MDP can match simpler strategies and need not win each episode.

## Reproduce it

1. In Agent Demo, select The courtyard. Set A to 65%, B to 40%, threshold to 70%, and seed to 1. Apply setup.
2. Choose 1,000 episodes and Run experiment. Exact weighted results reproduce the table; seeded sample averages approximate it.
3. Download the CSV to keep the configuration and results. Reusing the seed repeats the sampled episodes for every strategy.

Source and local setup: https://github.com/dannydee39/cse353-maze-game. With Node.js 22, run `npm ci` and `npm run dev`. Verify with `npm test` and `npm run build`. React, TypeScript, and Vite; the engine and planners run entirely in the browser.

These results assume known probabilities, independent fixed doors, and exact observations. Planning times vary by device.
