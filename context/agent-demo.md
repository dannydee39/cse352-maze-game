# Agent Demonstration

## Current implementation

The Agent Demo tab compares two strategies side by side. The left panel selects Cautious BFS, Optimistic BFS (the default), or Probability-threshold BFS from a dropdown. The right panel always shows the Belief-state MDP. Both sessions share a maze layout, opening probabilities, and seed, but maintain independent positions and observations. Switching the BFS strategy pauses and restarts both sessions on the applied configuration.

The Comparison setup panel emphasizes Maze layout, with a smaller episode seed for reproducibility and expandable probability/threshold settings. Apply setup starts a new comparison. A separate Simulation toolbar provides Run/Pause/Step/Restart, a speed slider from 1 to 10 steps per second, and planned-path visibility. Setup edits pause playback until applied. Changing tabs preserves the comparison and pauses animation.

The desktop workspace fits two equal strategy columns to the available window height. Matching fixed-height headers reserve equal space for the selector/title and plain-English description, keeping the mazes aligned when the selection changes. Metrics and vertical door knowledge share a compact footer below each maze. On phones the panels stack vertically. The experiment section below continues evaluating all four strategies independently of the selected live comparison.

Door markers show a probability ring, the door letter, and its exact opening percentage. A separate badge shows this agent’s knowledge: `?` unknown, `✓` open, or `×` closed. Revealed open doors turn sage green; closed doors turn dark with light lettering and a solid doorway line. Unknown markers have translucent centers so dashed doorway and route lines remain visible. The ring retains the original opening probability after discovery. Markers keep compact screen sizes as the maze scales and are shared with the playable view.

Setup, simulation controls, and the shared door card occupy a compact right-hand column beside the grid. This column scrolls independently when expanded settings need more space. The door card shows shared opening probabilities and the true sampled open/closed states as spectator-only information. It uses the engine’s seeded sampling function. Neither the true outcomes nor the seed are passed into planner observations; agents still learn door statuses only through their own discoveries.

Courtyard uses a fixed shuffled spanning tree. Door candidates must be at least six corridor moves and four grid cells from the entrance, and must each save at least four steps when open alone. Both reveal rooms must lie off every shortest safe route: visiting either room and continuing without that door must add at least two steps. This remains true when the other door is open. The selected pair stays at least three grid cells apart and keeps each door useful when both open. Shortest route lengths are 26 steps with both closed, 20 with either one open, and 18 with both open. Episode seeds change outcomes, not this layout.

At the default probabilities (A 65%, B 40%), exact expected episode costs are 26 steps for cautious BFS and the 70% threshold strategy, 30.9 for optimistic BFS, and 23.5 for the belief-state MDP. These costs include checking and backtracking, unlike the shortest routes with already-known outcomes above. Following the safe route reveals neither door.

The experiment section evaluates all positive-probability door configurations and 100 or 1,000 paired sampled episodes in a Web Worker. It reports expected/mean steps, total planning time per episode, completion, and the probability/frequency of taking more steps than the preset’s shortest door-free route. Exact and sampled results are labeled separately and can be exported as CSV. Planning caches start fresh per episode and are reused within it. Timing excludes movement, rendering, and animation.

Cheap to check and Expensive to check span the full 8×8 footprint using a shared four-step approach, the safe route, and the uncertain shortcut. Unused grid positions have no room floors or maze walls in either Play or Agent Demo. Including the approach, their safe route costs 17 steps, an open shortcut costs 11, and failed checks cost 19/29. The added approach preserves the previous checking tradeoff and probability cutoffs; the maze verification algorithm is unchanged.

## Experimental question

When does reasoning about the consequences of uncertain shortcuts improve navigation enough to justify its planning cost?

Compare decision strategies (policies), rather than only pathfinding algorithms. BFS finds a shortest path through a chosen graph; a strategy determines how unknown doors affect that graph or whether investigating them is worthwhile.

## Strategies

| Strategy | Decision rule | Purpose |
| --- | --- | --- |
| Cautious | Use BFS through regular corridors and known-open doors. Treat unknown doors as closed. | Establish a baseline that avoids uncertain shortcuts. |
| Optimistic | Use BFS assuming unknown doors are open. Replan after discoveries. | Measure the cost of assuming successful shortcuts. |
| Probability threshold | Use BFS allowing unknown doors only when their opening probability meets a configured threshold, initially 70%. | Test whether a simple probability rule is sufficient. |
| Expected-cost planner | Use the belief-state MDP and exact dynamic programming to minimize expected total steps, including movement to discoveries and possible backtracking. | Measure the benefit and computational cost of considering probability and consequences together. |

All strategies use the same observations, remember discoveries, and obey the same movement rules. Known-closed doors are blocked. Known-open doors are available regardless of the threshold. Replan the BFS strategies after each discovery and use consistent tie rules.

The threshold strategy considers probability but ignores the consequences of failure. A likely shortcut can still be expensive to investigate, while an unlikely shortcut may be worthwhile if checking it costs little. Threshold values are configurations of one strategy, rather than separate algorithms.

With correct probabilities and an exact implementation, the MDP planner is optimal in expected movement cost under the specified model. The experiment should measure the size of its advantage, when simpler strategies match it, and the planning time it requires. Optimal expected performance does not imply winning every individual episode. See [Berkeley CS188 notes on MDPs and optimal policies](https://inst.eecs.berkeley.edu/~cs188/sp24/assets/notes/cs188-sp24-note17.pdf).

## Experimental design

Vary opening probability, shortcut benefit, failure/backtracking cost, and door count. Change one factor at a time where possible; use several presets rather than drawing conclusions from one maze.

Measure:

- Mean steps to the exit.
- Initial and total planning time, separating fresh and reused caches.
- Frequency of long trips, using a stated step threshold or reporting an upper percentile.
- Completion or failure status.

Give each strategy a separate session with the same maze, probabilities, and episode seed. Keep the seed and hidden door outcomes outside the agent interface. If a future strategy randomizes its actions, give it a separate random seed.

For two to four doors, enumerate all door configurations and weight episode costs by their probabilities to obtain exact expected steps. Also run paired seeded episodes for replayable demonstrations. Record the map, probabilities, seeds, strategy configuration, and implementation version with results.

## Implementation boundaries

Implement strategies in TypeScript modules independent of React, using the existing interface:

```ts
interface Agent {
  chooseAction(observation: Observation): Action | Promise<Action>;
}
```

The first three strategies can share a BFS utility with configurable treatment of unknown doors. The MDP planner uses position and door knowledge as its decision state, with the public map and probabilities fixed for a planning problem.

The demonstration runner owns sessions, stepping, animation, resets, and timing. It supplies observations to an agent and submits the returned action through the same engine API used by human controls. The same strategy modules should run in Node.js for evaluation. Discard pending asynchronous decisions after a reset or strategy change.

## Demonstration focus

Show how the strategies differ under identical conditions: avoid uncertainty, assume success, consider probability alone, then consider probability and consequences. Explain which information supported a decision and compare resulting movement costs and planning times.

The four strategies are implemented. A limited-lookahead planner is an optional later extension for studying how much planning is enough. Systematic probability sweeps and a standalone Node evaluation command remain future work.
