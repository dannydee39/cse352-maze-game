# Dungeon Search

A local playable maze MVP built with React, TypeScript, Vite, and SVG. Use arrow keys or WASD to reach the exit; the on-screen keys are a static guide. Doors are observed from either adjacent room, and their status stays fixed for an episode. A door-free route always exists.

## Run locally

Use Node.js 20.19+ or a supported newer LTS release.

```sh
npm install
npm run dev
```

The terminal prints the local address. The server binds to loopback only.

```sh
npm test
npm run build
```

## What is implemented

- Three tabs: Play, Agent demonstrations, and About.
- A fixed 8 by 8 playable maze with two independently sampled doors.
- Seeded episodes, replay, movement controls, free observations, step count, and completion.
- Simultaneous demonstrations of Cautious BFS, Optimistic BFS, Probability-threshold BFS, and Belief-state MDP strategies, with fixed technical titles and plain-English descriptions.
- Three maze layouts, a distinct setup panel, and a separate simulation toolbar with run/pause/step/restart, configurable probabilities, seed, threshold, and a playback speed slider.
- A 2×2 agent grid sized to the desktop viewport, with full-height mazes and slim information columns combining strategy details, metrics, and vertical knowledge lists. Setup, playback, and spectator door probabilities/true states share a side column without revealing hidden outcomes to agents.
- Conditional planned paths, stable decision explanations, and expected remaining steps for the MDP planner.
- Exact weighted evaluation of all positive-probability door configurations, 100/1,000 paired sampled episodes, and CSV export. Experiments run in a Web Worker.

## Architecture

`src/core` has no dependency on React, the DOM, or wall-clock time. `createSession(maze, seed)` returns only `getObservation()` and `step(action)`. Sampled door outcomes remain private inside the session closure. The frozen public map contains door positions and opening probabilities, not their hidden outcomes. Observations are immutable snapshots containing position, remembered door states, legal actions, visited cells, and movement count.

Human controls use the adapter in `src/game/useGame.ts`. Agents implement `Agent.chooseAction(observation)` from `src/core/types.ts`; the demonstration runner submits their actions through the same session API. Planners receive observations and the public map only, never the episode seed or hidden-world configuration. The `plan` method additionally returns the conditional path and decision explanation. Step animation and controller scheduling live outside the engine.

The first three strategies share BFS with different treatments of unknown doors. The exact MDP solver searches shortest paths to the next discovery or exit, then recursively averages discovery outcomes. Every recursive reveal reduces uncertainty, avoiding recursion through ordinary corridor cycles. Its cache belongs to one fixed map and probability model. Tests compare its predicted values with exhaustive execution and verify all strategies finish legally across presets, probabilities, and seeds.

`createSessionWithDoors` lets the evaluation harness construct each hidden world explicitly. It returns the same restricted session interface; the outcome map is never passed to a planner. Exact expectations use independent door probabilities. Sampled runs use consecutive unsigned 32-bit episode seeds starting from the applied seed. Each strategy gets its own session with identical sampled conditions.

- `src/core/types.ts`: public domain contracts and grid helpers.
- `src/core/engine.ts`: episode state, movement and observations.
- `src/core/maze.ts`: validated map definition and fixed maze construction.
- `src/core/random.ts`: deterministic episode random source.
- `src/agents/pathfinding.ts` and `planner.ts`: shared BFS and all four strategy implementations.
- `src/agents/presets.ts`: cheap-to-check, expensive-to-check, and courtyard maps.
- `src/agents/runner.ts`: controller execution, legality checks, and planning timing.
- `src/agents/evaluation.ts`: framework-independent exact and sampled evaluation.
- `src/agents/evaluation.worker.ts`: browser background evaluation adapter.
- `src/agents/AgentDemo.tsx`, `AgentCard.tsx`, `DoorKnowledge.tsx`, `DoorOverview.tsx`, and `Experiment.tsx`: comparison, independent knowledge, spectator information, and results views.
- `src/game`: human controller adapter and playable view.
- `src/components/MazeBoard.tsx`: SVG rendering only.
- `src/styles.css`: responsive layout and centralized visual tokens.

Switching tabs preserves both the human expedition and demonstration state; leaving Agent Demo pauses animation. All four strategies run together; configuration changes take effect with Apply setup. Completed agents stay at the exit while unfinished agents continue. Experiment workers are cancelled when their applied configuration changes, preventing stale results.

Replay resets to the active seed; New expedition picks a new seed and clears all observations. Different seeds can produce the same door configuration because the playable maze has only four configurations.

## Reading the experiment

The cheap-to-check and expensive-to-check presets both have a 13-step door-free route and a 7-step open shortcut. A failed optimistic shortcut takes 15 or 25 steps respectively, including backtracking. At 50% open, their shortcut expectations are 11 and 16 steps. The MDP planner checks the cheap shortcut and takes the safe route in the expensive preset.

Exact weighted steps are distinct from sample averages. A long trip means more steps than the shortest door-free route in that preset. Planning time includes creating a fresh planner and its decisions within the episode, with per-episode caches; it excludes engine movement, animation, and rendering. It depends on browser/device/JIT behavior, so small timing differences are noisy. CSV export includes initial and total planning times, configuration metadata, the long-trip threshold, and implementation version. Failures produce no mean-step score rather than being silently counted as completed trips. The movement watchdog is a bug check, not the planning horizon.

## Design and next steps

Cream surfaces, charcoal walls and text, terracotta player/unknown-door markers, and muted green exit/open-door markers. Door symbols and labels accompany colors. The maze and game engine are independent of the site layout. Typography uses Google Fonts with system fallbacks; gameplay does not require those fonts or any remote service.

The evaluation modules can also be imported by a future Node CLI; a CLI command is not included yet. Further work could add more presets, probability sweeps, uncertainty intervals for sample averages, or limited-lookahead planning. There is no server or database dependency. Vite uses a relative asset base so the static build can later be hosted under a repository path.

Source requirements and the refined MDP specification are in `context/`.
