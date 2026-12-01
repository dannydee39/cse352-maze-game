# Dungeon Search

A playable maze project built with React, TypeScript, Vite, and SVG. Use arrow keys or WASD to reach the exit; the on-screen keys are a static guide. Doors are observed from either adjacent room, and their status stays fixed for an episode. A door-free route always exists.

## GitHub Pages

Site address: https://dannydee39.github.io/cse352-maze-game/

The `Deploy to GitHub Pages` workflow tests, builds, and publishes the site after pushes to `main`. The repository's Pages source must be set to **GitHub Actions**. It can also be deployed manually from the Actions tab. Vite uses relative asset paths so the app and experiment worker work under the repository subpath.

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
- Five shared 8 by 8 layouts available in Play and Agent Demo: The courtyard, Courtyard 2, Courtyard 3, Cheap to check, and Expensive to check. The Play board header selects the layout and starts a fresh run with the active seed.
- Seeded episodes, replay, movement controls, free observations, step count, and completion.
- A two-agent demonstration comparing a selectable BFS strategy (cautious, optimistic, or probability threshold) on the left with the Belief-state MDP on the right. Changing strategy restarts both agents on the same applied setup.
- A distinct setup panel and a separate simulation toolbar with run/pause/step/restart, configurable probabilities, seed, threshold, and a playback speed slider.
- Two equal agent columns sized to the desktop viewport, with fixed-height descriptions, aligned mazes, and compact metrics/knowledge footers. Setup, playback, and spectator door probabilities/true states share a side column without revealing hidden outcomes to agents.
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
- `src/core/presets.ts`: shared cheap-to-check, expensive-to-check, and courtyard maps.
- `src/agents/runner.ts`: controller execution, legality checks, and planning timing.
- `src/agents/evaluation.ts`: framework-independent exact and sampled evaluation.
- `src/agents/evaluation.worker.ts`: browser background evaluation adapter.
- `src/agents/AgentDemo.tsx`, `AgentCard.tsx`, `DoorKnowledge.tsx`, `DoorOverview.tsx`, and `Experiment.tsx`: comparison, independent knowledge, spectator information, and results views.
- `src/game`: human controller adapter and playable view.
- `src/components/MazeBoard.tsx`: SVG rendering only.
- `src/styles.css`: responsive layout and centralized visual tokens.

Switching tabs preserves both the human expedition and demonstration state; leaving Agent Demo pauses animation. The selected BFS strategy runs alongside the MDP; configuration changes take effect with Apply setup. Completed agents stay at the exit while the other continues. Batch experiments still evaluate all four strategies. Experiment workers are cancelled when their applied configuration changes, preventing stale results.

Replay resets the selected layout to the active seed; New expedition keeps that layout, picks a new seed, and clears all observations. Changing the Play layout resets movement and discoveries while keeping the active seed. A layout with one door has two hidden configurations; Courtyard has four, so different seeds can produce the same configuration.

## Reading the experiment

The cheap-to-check and expensive-to-check presets both span all eight rows and columns. They share a four-step approach to the decision, a 17-step door-free route, and an 11-step open shortcut. A failed optimistic shortcut takes 19 or 29 steps respectively, including backtracking. At 50% open, their shortcut expectations are 15 and 20 steps. The MDP planner checks the cheap shortcut and takes the safe route in the expensive preset.

These two presets contain only their shared approach, safe route, and shortcut, with unused grid positions rendered as blank space. The three courtyard layouts retain full mazes. The same map validation and movement rules apply to all five layouts.

Courtyard 2 has a 32-step door-free route with an 80% early shortcut and a 30% later shortcut; both open shorten the route to 16 steps. Courtyard 3 has a 24-step door-free route with a 35% first shortcut and a more valuable 75% second shortcut; both open shorten the route to 14 steps. Their fixed layout seeds are separate from episode seeds. Each courtyard door requires a detour to discover and remains useful when the other door is open.

Exact weighted steps are distinct from sample averages. A long trip means more steps than the shortest door-free route in that preset. Planning time includes creating a fresh planner and its decisions within the episode, with per-episode caches; it excludes engine movement, animation, and rendering. It depends on browser/device/JIT behavior, so small timing differences are noisy. CSV export includes initial and total planning times, configuration metadata, the long-trip threshold, and implementation version. Failures produce no mean-step score rather than being silently counted as completed trips. The movement watchdog is a bug check, not the planning horizon.

## Design and next steps

Cream surfaces, charcoal walls and text, terracotta player/unknown-door markers, and muted green exit/open-door markers. Door symbols and labels accompany colors. The maze and game engine are independent of the site layout. Typography uses Google Fonts with system fallbacks; gameplay does not require those fonts or any remote service.

The evaluation modules can also be imported by a future Node CLI; a CLI command is not included yet. Further work could add more presets, probability sweeps, uncertainty intervals for sample averages, or limited-lookahead planning. There is no server or database dependency. Vite uses a relative asset base so the static build can later be hosted under a repository path.

Source requirements and the refined MDP specification are in `context/`.
