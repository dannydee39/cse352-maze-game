# Dungeon Search

> **This README is not the project report.** The report is on the **About** tab of the [live website](https://dannydee39.github.io/cse352-maze-game/).

**Play and view the agent demonstration:** [dannydee39.github.io/cse352-maze-game](https://dannydee39.github.io/cse352-maze-game/)

An 8×8 maze inspired by the Canadian Traveller Problem. The map is known, but doors are uncertain. The project asks when an agent should investigate a possible shortcut to minimize expected steps to the exit.

## About this project

The project went through several game ideas before focusing on uncertainty in an otherwise simple environment. BFS can find a shortest path through a fully known maze. Uncertain doors introduce another decision: whether the potential shortcut is worth the cost of investigating it and possibly turning back.

## Tech stack

React, TypeScript, Vite, and SVG. TypeScript lets the game engine, agent simulations, and interface share data types and movement rules. Everything, including the simulations, runs locally in the visitor's browser; no simulation server is required.

## Solving and state

- The maze is stored as an 8×8 graph.
- The agent knows the layout and each door's opening probability.
- Door outcomes are sampled once per run and remain fixed.
- Reaching either adjacent cell reveals a door's status for free; getting there costs movement steps.
- The decision state combines current location with remembered door knowledge: unknown, open, or closed.

## Models

- **Cautious BFS:** avoids unknown doors.
- **Optimistic BFS:** finds a shortest route assuming unknown doors are open.
- **Threshold BFS:** allows unknown doors when their opening odds meet a cutoff.
- **Belief-state MDP:** weighs possible discoveries and their consequences to minimize expected total steps.

The MDP uses exact dynamic programming with BFS between discoveries and cached answers for repeated states. It evaluates travel cost plus the probability-weighted remaining cost after each possible outcome, chooses an option, executes one move, and updates its decision as information arrives.

A shorter route on the map is not always the cheaper policy: the cost of checking and backtracking matters alongside the opening probability.

## What is implemented

- **Play, Agent Demo, and About** tabs.
- Five shared 8×8 layouts: The courtyard, Courtyard 2, Courtyard 3, Cheap to check, and Expensive to check.
- Playable movement with WASD or arrow keys, step counting, automatic door discovery, and exit detection.
- Seeded episodes, replay, and new expeditions.
- Door probability rings and separate unknown/open/closed indicators.
- A side-by-side demonstration comparing one selectable BFS strategy with the belief-state MDP under the same maze and hidden outcomes.
- Configurable maze layout, episode seed, door probabilities, and probability threshold.
- Run/pause, single-step, restart, playback speed, and planned-path controls.
- Each agent's own door knowledge, decision explanation, and the MDP's expected remaining steps.
- A spectator view of actual door outcomes, kept separate from agent knowledge.

The live site is hosted on GitHub Pages and updates automatically after pushes to `main`.
