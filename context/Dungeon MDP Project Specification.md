# Dungeon Navigation Project Specification with MDP Planning

Build an 8×8 dungeon navigation demo in which an agent chooses routes through corridors and hidden doors. The project will use a Markov decision process (MDP) to minimize expected steps to the exit and compare its policy with optimistic breadth-first search (BFS). The main question is: when is investigating an uncertain shortcut worth the risk of backtracking?

This specification preserves the supplied brief’s fixed hidden doors and adds an explicit MDP model, solver contract, evaluation plan, and completion criteria.

# Requirements and proposed refinements

| Status | Scope |
| --- | --- |
| Retained from the supplied brief | 8×8 grid; known map and door probabilities; independently sampled door statuses fixed within each run; free observation of adjacent doors; persistent observations; unit movement cost; guaranteed door-free route; exact planning versus optimistic BFS; Run, Step, and Reset controls. |
| Requested addition | Incorporate MDP planning into the project. |
| Proposed implementation scope | Use a finite belief-state MDP, solve it exactly through dynamic programming over door discoveries, and expose expected remaining cost and chosen actions in the demo. Begin with two doors and expand to at most four for the core evaluation. |
| Optional extensions | A conventional value-iteration solver for cross-checking small cases, additional presets, or a policy/value overlay. |

The attached document is a preliminary brief, rather than the original assignment handout. Its course label is CSE 352, and it reports a December 1, 2026 deadline, teams of one or two, working code, a student-authored evaluation report, and a five-minute presentation and demo. Confirm those administrative details against the course handout before submission; the directory name alone does not resolve the course number.

# Game rules

1. Represent the maze as a graph with up to 64 room vertices and orthogonal corridor edges. Doors occupy edges, not cells.
2. Show the start, exit, walls, door locations, and each door’s opening probability before play.
3. At reset, sample every door independently once. Its status remains fixed until the next reset.
4. Reveal all doors incident to the current room at initialization and immediately after every move. Observation has no separate action or step cost.
5. Permit movement through regular corridors and observed-open doors. An observed-closed door blocks movement. Every adjacent door has already been observed before the next action, so attempting an unknown door is unnecessary.
6. Preserve observations for the entire episode. Revisited doors retain their known status.
7. Charge one step per room-to-room movement, including the move into the exit. Stop immediately at the exit.
8. Validate that every preset contains a start-to-exit path using only regular corridors.

An episode is one sampled configuration and one complete trip. Reset clears observations and the step count and samples a new configuration. A replay control or evaluation harness must also support reusing an existing configuration.

# MDP formulation

The hidden physical world is partially observable. Use an MDP over the agent’s belief about that world: its current room and accumulated door observations. Belief-state planning preserves the information needed to choose future actions; this is the standard connection between POMDPs and belief MDPs. [MIT notes on planning under uncertainty](https://underactuated.csail.mit.edu/belief.html)

For this project, independence, fixed door statuses, and exact observations make that belief representation especially simple. An unseen door retains its original opening probability; an observed door has probability zero or one. No general POMDP solver is needed.

| Element | Project definition |
| --- | --- |
| State | s = (v, k), where v is the current room and k records unknown, open, or closed for each door. States are normalized after all free observations at v. |
| State bound | At most 64 × 3^d encodings for d doors; many are unreachable. Two doors give at most 576 encodings; four give at most 5,184. |
| Actions | Legal moves north, south, east, or west through currently traversable edges. |
| Transition model | The room changes deterministically. New observations at the destination create probabilistic successor knowledge states. |
| Cost | One per move; zero after termination. Equivalently, reward is −1 per move and zero thereafter. |
| Terminal state | Any normalized state whose room is the exit; its remaining cost is zero. |
| Objective | Minimize expected total steps until first reaching the exit. |
| Horizon and discount | Undiscounted stochastic shortest path, with discount factor 1. A discount below 1 would change the objective. |
| Policy | A mapping from current room and door knowledge to the next legal action. |

If entering a room reveals r previously unknown doors, enumerate their possible joint outcomes. Multiply the appropriate opening and closing probabilities because the doors are independent. Omit zero-probability outcomes. If no new door is revealed, there is one successor with probability one.

Initialize by sampling the hidden world and applying the free start-room observations before the first decision. The planner may use probabilities and observations but must never receive unrevealed sampled statuses.

# Bellman objective

Let V*(s) denote the minimum expected remaining movement cost, and T(s′ | s,a) the transition probabilities defined above.

```math
V^*(s)=
\begin{cases}
0, & v=\mathrm{exit},\\
\displaystyle\min_{a\in A(s)}
\left[1+\sum_{s'}T(s'\mid s,a)V^*(s')\right], & \text{otherwise}.
\end{cases}
```

Select a minimizing action to obtain the policy. Use a consistent tie rule so replayed runs are reproducible.

A door-free route supplies a finite-cost way to finish from every room reachable during valid play: the agent can retrace its route to the start and then follow the guaranteed route. Policies that loop forever incur infinite movement cost. An evaluation watchdog may flag a solver bug, but a turn limit must not define the planning objective.

# Planning algorithms

## Main solver

Implement exact dynamic programming using the brief’s BFS search between discoveries. This is an exact solver for the specified MDP, using paths as temporary macro actions to avoid recursion through ordinary movement cycles.

1. For a normalized state, run BFS through regular corridors and known-open doors.
2. Treat the exit and rooms that reveal an unknown door as stopping points. Do not expand a path beyond its first such event.
3. For every reachable event room, retain a shortest path and its length L.
4. An exit path has value L. A reveal path has value L plus the probability-weighted optimal remaining cost after the reveal.
5. Choose the lowest-cost candidate, cache its value and selected path, and execute the path one move at a time.
6. At a discovery, continue from the resulting state and choose the next path.

Every recursive reveal reduces the number of unknown doors. With none remaining, the answer is the ordinary BFS distance to the exit. Paths without an observation provide no new information, so unnecessary detours before the same first event cannot improve cost.

Cache by room and door knowledge within a fixed map and probability model. Clear or version caches whenever the map or probabilities change. Editing probabilities starts a fresh episode.

This solver realizes both the original tree-based search idea and the MDP objective. They are two descriptions of the same primary planner, rather than independent algorithms to count as separate experimental competitors.

## Comparison baseline

Optimistic BFS treats all unknown doors as open, computes a shortest route, and replans when observations invalidate or change that route. It obeys the same observation and movement rules and does not read hidden statuses.

Optionally show the shortest door-free route as a reference. A fully informed BFS solver may be used offline as a lower bound on steps for each sampled world; label its extra information explicitly.

# Demo requirements

Display the maze, agent, start, exit, steps taken, solver selection, and each door’s opening probability. Unknown doors display “?”; observed doors display distinct open and closed symbols as well as color.

Provide Run, Pause, Step, Reset, preset selection, and reproducible seed or replay selection. Step advances exactly one movement and its resulting observations. Disable movement after reaching the exit.

For the MDP solver, show expected remaining steps and the currently selected path to the next discovery or exit. Label the path as conditional: future discoveries can change it.

The minimum demo uses one maze with two doors. It must demonstrate a closed door causing a route change and a probability change causing a different initial choice. The core evaluation adds presets with different costs of backtracking.

# Software boundaries

| Component | Responsibilities |
| --- | --- |
| Maze definition | Rooms, corridors, start, exit, door IDs, probabilities, and validation of the guaranteed route. |
| Episode engine | Seeded sampling, legal moves, free observations, persistent knowledge, terminal detection, and step counts. |
| MDP model | Normalized states, legal actions, successor probabilities, and movement costs. |
| Planner | Exact values, cached event paths, and next actions using only the public model and observations. |
| Baseline | Optimistic BFS under the identical public observation contract. |
| Interface | Render state, controls, route intent, and solver statistics. |
| Evaluation runner | Replay configurations across solvers, measure cost and time, and export results. |

Keep the hidden sampled door configuration inside the engine. Supply planners with the map, probabilities, current room, and observed statuses through a separate public view. This boundary makes accidental access to hidden information detectable.

Use the same engine and planner code for the demo and evaluation. Choose the implementation language and frontend based on course constraints and the existing project setup.

# Evaluation plan

Build three small preset types: a shortcut with little backtracking, a tempting shortcut with substantial backtracking, and two uncertain doors that produce different continuation choices. Keep maps fixed while varying selected door probabilities, for example 0.2, 0.5, and 0.8.

For each preset and probability setting:

1. Enumerate all 2^d door configurations for d ≤ 4. Run both policies on every positive-probability configuration and weight episode lengths by the configuration probabilities. This yields exact expected movement costs for these small experiments.
2. Run a proposed 1,000 seeded sampled episodes as an empirical demonstration. Pair the solvers on identical hidden configurations. Report the trial count and seeds.
3. Record steps to exit, completion status, initial planning time, total planning time, and number of cached states or expanded states. Separate fresh-cache planning from reused-cache execution.
4. Compare the MDP’s computed initial value with its weighted evaluation cost. When start-room doors are revealed for free, average the post-observation values over those initial observations.
5. Report exact expected steps alongside sampled mean steps and uncertainty intervals. Analyze paired step differences; do not assume an optimal policy wins on every individual configuration.

Expected finding to test: the MDP planner should avoid expensive failed shortcuts when their probabilities are low, and use them when their expected benefit is large. Its exact expected cost should be no greater than the baseline’s under the same initial information, within numerical tolerance. Planning-time advantages must be measured rather than assumed.

Export a results table containing preset, probabilities, solver, configuration or seed, steps, completion, and timing. Include aggregate expected costs and planning-time summaries in the evaluation report.

# Acceptance criteria

- The engine samples once per episode, reveals adjacent doors for free, remembers observations, and charges exactly one step per legal move.
- A planner cannot inspect unrevealed sampled door statuses.
- Successor probabilities sum to one within numerical tolerance; known statuses never change.
- The same room with different door knowledge can produce different values and actions.
- With no doors, the exact planner returns the BFS shortest-path distance.
- Multiple doors revealed together produce the correct joint outcomes.
- Probability values zero and one work without impossible branches or numerical errors.
- Cyclic corridors do not cause recursive loops in the exact solver.
- Reset and replay reproduce the documented sampling behavior; editing probabilities invalidates cached values.
- On a one-door validation scenario with a six-step safe route and shortcut totals of four steps if open and ten if closed, the shortcut’s expected cost is 10 − 6p. The planner selects the safe route at p = 0.5, selects the shortcut at p = 0.8, and ties at p = 2/3. Construct the scenario so these totals include all movement and allow no additional strategy that changes the comparison.
- Exact weighted evaluation agrees with the planner’s expected cost within a specified numerical tolerance, such as 10^−8 on these small cases.
- Both solvers reach the exit on every positive-probability configuration in the core evaluation. Any watchdog termination is reported as a failure, rather than as a completed trip.

# Build sequence and deliverables

1. **Working maze:** implement map validation, episode sampling, observations, legal movement, and the two-door display.
2. **Working comparison:** implement optimistic BFS and verify seeded replay.
3. **MDP planner:** implement normalized states, probabilistic reveal outcomes, Bellman costs, and cached exact planning.
4. **Verified demo:** add expected-cost display, route changes, probability editing, and the acceptance scenarios.
5. **Evaluation and submission:** run the paired experiments, export results, and prepare the report and presentation.

Deliver the runnable project, a README with setup and controls, preset definitions, reproducible experiment configuration and results, this specification, a student-authored evaluation report, and a five-minute presentation/demo if confirmed by the handout.

Keep the core project to fixed independent doors and known probabilities. Moving enemies, changing doors, noisy sensing, learned probabilities, and reinforcement learning would require additional modeling and are outside this scope.

For the presentation, explain the maze and hidden information, identify the MDP state/action/transition/cost model, show one discovery changing a decision, and present the measured comparison with optimistic BFS.

# Sources

- **Project requirements:** the supplied *Dungeon Search Project Brief.md*, headed “Maze Navigation with Hidden Doors.” The retained rules and reported submission details above come from that brief.
- **Requested refinement:** incorporate an MDP into the project.
- **Technical background:** [Russ Tedrake, Planning Under Uncertainty, MIT](https://underactuated.csail.mit.edu/belief.html), for belief states and the belief-MDP connection. The finite door representation and solver design above specialize that framework to this project.

