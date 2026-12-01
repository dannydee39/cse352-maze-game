# Dungeon Search: presentation guide

Use this as speaker notes, with demonstration cues rather than a timed script. Quoted passages provide the spoken spine; tables, calculations, and demo instructions are prompts rather than text to read line by line. Follow the main story through the conclusion, then use the proposed additions and technical backup selectively. The central question is: **when is it worth spending steps to find out whether a shortcut is usable?**

All current-map numbers below reflect the full 8×8 layouts with the shared four-step approach. The cheap/expensive maps now have a 17-step safe route, not the older 13-step route. Proposed additions are explicitly labeled.

## Open with the game

“This is a navigation game with a known map and uncertain doors. The goal is to reach the exit in as few movement steps as possible. The interesting decision is whether to take a safe route or investigate a shortcut that might be blocked.”

Show **Play → Cheap to check**. Point to the entrance, exit, safe route, door, and probability ring. Make a couple of moves, rather than playing an entire episode.

Explain the rules that matter to the algorithms:

- Each door is sampled independently once at the start of an episode. It stays open or closed for that entire episode.
- The agent knows door locations and opening probabilities. It learns an outcome when it reaches either room beside the door.
- Observing is free, but traveling to the observation point costs steps. Backtracking also costs steps.
- A door-free route always exists, so investigating is a choice rather than a requirement for finishing.

“Seeing a door is free. Getting into position to see it can be costly.”

## Explain the representation and the search problem

“The maze is a graph laid over an 8×8 grid. Rooms have integer IDs; corridors and doors connect pairs of orthogonally adjacent rooms. Missing connections are walls. The minimal maps leave unused grid positions blank.”

Room IDs use `row * 8 + column`, with zero-based coordinates. Doors belong to edges, not rooms. The layout is public; actual door outcomes are private inside the episode engine.

The agent's decision state contains its location and remembered discoveries:

```
type DecisionState = {
  position: number;
  knowledge: Record<string, 'unknown' | 'open' | 'closed'>;
};
```

“Location alone is insufficient. If I return to the same junction after finding a closed door, the room is the same but the decision problem has changed.”

**Demonstration: the same room, different state.** In Agent Demo, select Cheap to check, opening probability 50%, and seed 1; click Apply setup. Use Step four times to reach room 32 (row 5, column 1), then twice more to investigate A and return to that junction. The MDP's states are:

```ts
// After four moves: deciding whether to investigate.
{ position: 32, knowledge: { A: 'unknown' } }

// After six moves: back at the same junction with new information.
{ position: 32, knowledge: { A: 'closed' } }
```

At the first state it investigates; at the second it follows the safe route. Expected remaining steps change from 11 to 13. These are remaining costs at the junction, not total episode costs.

Summarize the formulation:

| Element | Project definition |
| --- | --- |
| State | Current room and remembered door knowledge. |
| Actions | Legal north, south, east, or west moves. |
| Transition | A move changes the room; arrival reveals incident doors and updates knowledge. |
| Cost | One per legal move, including backtracking; zero remaining cost at the exit. |
| Goal | Reach the exit while minimizing expected total movement cost. |
| Policy | A rule choosing an action from the current decision state. |

Movement through an available edge is deterministic. Before a discovery, the agent is uncertain about which knowledge state will result. Observation occurs immediately on arrival, before the next decision; there is no separate “test door” action.

With `d` doors, each knowledge entry has three possibilities. A loose grid-based bound is `64 × 3^d` state encodings: 576 for two doors and 5,184 for four. Many are unreachable or inconsistent with immediate observations. The minimal one-door maps have only 24 occupied rooms, so 64 is an upper bound on positions rather than their actual room count. Steps taken and visited-room shading support evaluation/display; they are not needed in this solver's decision-state key.

## Describe the search tree and branching factor

Draw a small tree with a decision node, an investigation, and open/closed branches. Emphasize that its nodes represent **location plus knowledge**, rather than room coordinates alone.

```text
Current room + knowledge
├── Follow a known route toward the exit
└── Travel to discover A
    ├── A opens, probability p
    │   └── Choose the best continuation with A known open
    └── A closes, probability 1 − p
        └── Choose the best continuation with A known closed
```

There are two useful views of branching:

- **Movement view:** at most four actions, because movement is orthogonal. Walls, boundaries, closed doors, and termination reduce the actual branching factor. A move revealing one uncertain door can have two knowledge outcomes. Revealing `r` unknown doors together gives up to `2^r` joint outcomes; impossible outcomes are omitted.
- **Implemented search view:** the solver groups movement into shortest paths to the next discovery or exit. With `u` unknown doors, there are at most `2u + 1` distinct candidate destinations: two endpoints per unknown door and the exit. Often fewer are reachable before another event stops the path.

“At decision nodes I choose the smallest expected cost. At chance nodes I take a probability-weighted average.”

A familiar room can appear multiple times in the unrolled tree. Identical room-and-knowledge states are the same subproblem and can share a cached answer. Branching factor, number of states, and number of complete hidden worlds are different quantities: two doors produce four worlds, not merely four decision states.

## Introduce MDPs, partial observability, and belief states

“An MDP, or Markov decision process, describes sequential decisions using states, actions, transition probabilities, and rewards or costs. The Markov property means that the present state contains the information needed to predict what happens next, given an action.” [Background: Berkeley CS188 on MDPs](https://inst.eecs.berkeley.edu/~cs188/textbook/mdp/markov-decision-processes.html).

The hidden physical situation here is a **POMDP: a partially observable Markov decision process**. The agent sees its location and discoveries, but not the complete door configuration. Partial observability concerns what the agent can observe; it does not require noisy movement or doors that change over time.

A **belief state** is a probability distribution over possible hidden states. Planning can use that distribution as its state: the agent can know its own belief even while the physical world remains partly hidden. This is the belief-state MDP formulation. [Background: MIT notes on belief states and planning under uncertainty](https://underactuated.csail.mit.edu/belief.html).

“If A is unknown with a 65% opening probability, I consider both possible outcomes. After observing A closed, my belief assigns zero probability to worlds where A is open.”

This project's belief representation is compact because doors are independent, fixed within an episode, and observed exactly. An unknown door retains its supplied probability; an observed door has effective opening probability zero or one. The ternary knowledge record plus the fixed map/probabilities therefore represents the relevant belief without a general-purpose belief-distribution data structure. Observing A does not change an independent, unobserved B's probability.

The ring continues displaying the original opening probability; the badge and marker color display discovered knowledge. The spectator card's true outcomes are unavailable to planners. Seeds also stay outside their observations.

“The agent plans using a supplied model. There is no training phase.”

**Brief certainty comparison:** use the MDP panel on a one-door map at 0% and 100%, then return to 50%. At the endpoints there is only one possible outcome under the model; intermediate probabilities require considering both. A `?` badge can remain until physical observation even when a 0% or 100% model probability already determines the outcome. The deliberately simple BFS baselines need not behave optimally at those endpoints, so point to the MDP for this comparison.

## Explain the weighted decision, with a concrete comparison

Let `V(s)` mean the minimum expected remaining steps from state `s`. For a path to discover A, the solver evaluates:

```math
Q(s,\text{investigate A}) = L + p_A V(s_{\text{open}}) + (1-p_A)V(s_{\text{closed}})
```

Here `L` is the approach distance. Each successor value already includes the best continuation after that particular discovery. The agent compares this with other discoveries and any reachable exit route, choosing the smallest value.

“I am not averaging two routes and committing to one of them. I am evaluating a conditional plan: what I would do if the door opens, and what I would do if it closes.”

**Main comparison: the same probability, different consequences.** Show Cheap to check and Expensive to check at 50%. Start with Optimistic BFS on the left and the MDP on the right.

| Total steps from the entrance | Cheap to check | Expensive to check |
| --- | ---: | ---: |
| Safe route | 17 | 17 |
| Investigate and find the door open | 11 | 11 |
| Investigate and find the door closed | 19 | 29 |
| Expected cost of investigating at 50% | `0.5×11 + 0.5×19 = 15` | `0.5×11 + 0.5×29 = 20` |
| MDP choice | Investigate: 15 < 17 | Safe route: 17 < 20 |

These numeric branches are **total episode costs**, including the shared approach and backtracking. Do not add the approach a second time.

Use seed 1 to show a closed door: the cheap-map MDP investigates and finishes in 19 steps, while the expensive-map MDP avoids the failed check and finishes in 17. This also establishes that an optimal expected-cost policy can lose an individual episode: cautious BFS takes 17 on that cheap-map run, even though its expectation is worse than the MDP's 15.

Switch the left panel to Probability-threshold BFS at the default 70% threshold. It rejects the 50% door in both layouts, missing the worthwhile cheap check. Changing the left strategy restarts both agents, so present the runs as separate comparisons.

“Probability alone is not enough. The cost of being wrong matters.”

If useful, show the expensive map at 65% versus 70%, or 50% versus 80%. The MDP changes its decision. The exact break-even probabilities are 25% for the cheap map and two-thirds for the expensive map; equality is a tie. Maximum uncertainty at 50% is different from being near a decision boundary.

## Explain the actual solver method

The MDP is the model. The implemented solution method is **exact dynamic programming with memoization over discoveries, using BFS between them**.

1. From the current room and knowledge, BFS explores regular corridors and known-open doors.
2. It stops each path at its first new discovery or the exit. It keeps a shortest path to each event room.
3. Exit candidates cost their path length. Discovery candidates cost their path length plus the probability-weighted optimal continuation.
4. The solver takes the minimum and caches the value and chosen path by position and knowledge.
5. The controller executes one legal move. It plans again from the new observation, reusing the solver's cache within the episode.

“BFS handles how to get to an informative place. Dynamic programming handles whether going there is worthwhile.”

Explain why this compression works: with unit movement costs and no new observations along a path, extra steps before the same first event cannot help. Every recursive discovery resolves at least one unknown door, so recursion progresses through knowledge states rather than circling through corridor movements forever. There are at most `d` discovery events along a branch, although an episode can contain many more than `d` movement steps.

This connects to expectation-based tree search from class: choices take minima of costs, chance branches take weighted expectations, and repeated subproblems share results. The planner enumerates relevant outcomes exactly; Monte Carlo sampling is used in episode evaluation, not to choose its actions.

## Show a genuinely conditional two-door plan

**Existing demo: Courtyard, A 80%, B 80%.** Use the MDP on the right; compare two replayable seeds. Click Apply setup after editing probabilities or seed.

| Seed | What A reveals at step 6 | MDP's next intention | Final MDP steps |
| --- | --- | --- | ---: |
| 1 | Open | Follow a known route to the exit; leave B unknown | 20 |
| 4 | Closed | Investigate B; this seed reveals B open | 24 |

Use Step around the sixth move or pause there. The current intention is in the metrics footer and is also available by hovering over status if truncated. Restarting with the other seed clears knowledge; it is a separate episode.

“B has the same 80% probability in both cases. Whether I should investigate it depends on what I learned about A. The plan is a policy over possible future information, not one fixed path.”

A deterministic planner supplied with the complete true configuration would search a single known graph. Here the planner evaluates possible discoveries and the different decisions they would justify. This adaptive example is worth keeping even when it produces no dramatic victory over the baseline.

For a separate, visually clear contrast, Courtyard's default A 65% / B 40%, seed 8, gives 36 steps for optimistic BFS and 20 for MDP. Use it as an illustration, not as the entire evaluation.

## Use the experiment results to support the story

“An animation shows one outcome. To compare policies, I also need to evaluate outcomes I did not happen to show.”

Use **Compare across episodes**, at the bottom of Agent Demo:

1. Apply the intended maze, probabilities, threshold, and seed. The live comparison shows two agents; the experiment still evaluates all four strategies.
2. Choose 1,000 episodes and click **Run experiment**. This is separate from the animation's Run button.
3. Start with **Exact weighted results**. The current one-door maps have two configurations; Courtyard has four. The evaluator runs every positive-probability configuration and weights episode lengths by the model probabilities.
4. Switch to **Seeded sample averages**. These use the same sequence of sampled worlds across strategies. Explain why finite-sample averages can differ from exact expectations. With start seed 353 and 1,000 episodes, the sequence is 353 through 1352.
5. Download the CSV and retain the configuration with the results. Changing the applied setup clears the displayed results, so capture comparison cases beforehand.

Current exact reference values, with a 70% threshold:

| Applied configuration | Cautious | Optimistic | Threshold | MDP |
| --- | ---: | ---: | ---: | ---: |
| Cheap to check, A 50% | 17 | 15 | 17 | 15 |
| Expensive to check, A 50% | 17 | 20 | 17 | 17 |
| Courtyard, A 65% / B 40% | 26 | 30.90 | 26 | 23.50 |
| Courtyard, A 80% / B 80% | 26 | 22.80 | 22.80 | 21.52 |

Point out three things rather than reading every cell:

- The MDP can match a simpler strategy when that strategy already makes the right choice.
- It avoids costly optimism and recognizes useful checks that a fixed probability threshold misses.
- It minimizes an expectation under the stated model, not the worst case or the probability of ever having a long trip.

The **Long trips** column means taking more steps than that map's shortest door-free route: 17 here, or 26 in Courtyard. Cheap checking accepts a 50% chance of a 19-step trip to achieve a 15-step expectation. Cautious BFS avoids that risk but averages 17.

Planning time includes a fresh planner and its decisions, with caching within each episode; it excludes movement execution, rendering, and playback delays. Small timings are noisy. Frame computation as a measured cost of better decisions, and avoid inferring algorithmic speed from animation speed.

## Close with the finding

“What makes this agent intelligent is that it represents uncertainty, considers the consequences of different discoveries, and chooses actions that account for both travel and information. A shorter route on the map is not always the cheaper policy.”

Mention the model's limits: known probabilities, independent static doors, exact observations, unit movement costs, and a small number of doors. These assumptions make the compact belief state and exact solution possible. Controlled presets isolate a decision-making effect; they do not establish performance on every possible maze.

## Possible final additions that would strengthen this presentation

These are proposed additions, not features already available in the interface. Prioritize the first three.

| Addition | Point it would make |
| --- | --- |
| Expandable decision inspector showing safe/check-A/check-B costs and chance branches | Makes the weighted equation and rejected alternatives visible during the explanation. |
| Exact probability-sweep graphs for both one-door maps | Shows different decision boundaries, with MDP following the cheaper option as probability changes. Mark 25% and two-thirds; show ties honestly. |
| Fully informed BFS reference in results | Separates the cost of navigation from the cost of hidden information. Label it an oracle with extra knowledge, not a fair competing agent. |
| Pause on discovery / Next discovery | Makes the same-room and conditional two-door demonstrations easier to present. |
| Cached-state/expanded-state counts and a controlled three- or four-door preset | Demonstrates the computational effect of extra uncertainty, beyond noisy wall-clock timings. State encodings grow as `3^d`; exhaustive world evaluation grows as `2^d`. |
| Saved experiment command/configurations, paired differences, and sample uncertainty intervals | Supports reproducibility and distinguishes exact results from sampling variation. The current CSV contains aggregates, not raw episode traces. |

For the proposed oracle, the default Courtyard's known-world shortest paths are 26, 20, 20, and 18 steps for neither, only A, only B, and both open. Weighting them gives **20.74 expected steps**, compared with the actual MDP's 23.50. The 2.76-step gap is the benefit of perfect information from the start; that reference is not currently shown in the results UI.

### Optional additional maze demonstrations

- **Free-information control, not currently in the library:** make a mandatory shared corridor reveal the door before the route choice. Show why information has no extra travel cost there. Compare with the present detour-required maps; this checks whether the benchmark actually requires information-seeking.
- **Highly likely but poor investment, proposed:** combine a 90% door with a tiny shortcut benefit and a long failed-check detour. Verify the expected-cost inequality before presenting the geometry; high probability alone should not determine the choice.
- **Unlikely but cheap to test, proposed:** combine a low opening probability with a large shortcut benefit and a very small failure penalty. Again verify the costs; low probability need not imply rejection.
- **Joint discovery, proposed UI preset:** place two doors at one observation room. At 50% each, the chance node has four equally likely outcomes. This illustrates `2^r` branching and independent probabilities. The engine/solver already handle joint reveals in tests, but no named UI preset specifically demonstrates this case.

For a short talk, keep the cheap/expensive comparison and the conditional Courtyard example. Use one certainty comparison briefly, and keep the remaining variants for questions or an extended demonstration.

## Preparation and technical backup

- Rehearse the actual settings and seeds above. The shared four-step approach means movement initially looks identical in the two shortcut maps; point to the first junction before discussing their different choices.
- The standard movement-level Bellman equation is `V*(s) = min_a [1 + Σ_s' T(s'|s,a)V*(s')]`, with zero at the exit. This is an undiscounted stochastic shortest-path objective: discount factor 1. The discovery-level equation above groups several movements into one candidate path.
- A sampled door is not rerolled when visited. Chance branches represent the planner's uncertainty about a fixed outcome. The complete history is unnecessary because current position and remembered observations retain the relevant information.
- A reveal can increase expected remaining cost by removing a hoped-for shortcut. That is a belief update, not evidence that the solver's original expectation was incorrect.
- The assignment outline asks for state, actions, transitions, goal, search-tree structure, branching factor, genuine probability, and evaluated design choices. The professor's later comments emphasize explaining the algorithm and providing an informative About/README page. The original outline mentions a five-minute slot; trim optional material to the actual assigned length.

Implementation anchors: [maze contracts](../src/core/types.ts), [episode engine](../src/core/engine.ts), [shared layouts](../src/core/presets.ts), [BFS utilities](../src/agents/pathfinding.ts), [MDP solver](../src/agents/planner.ts), [evaluation](../src/agents/evaluation.ts), and [experiment interface](../src/agents/Experiment.tsx).

Local project references: [original assignment](project_instructions.pdf), [professor's comments](additional_reqs.md), [MDP design specification](Dungeon%20MDP%20Project%20Specification.md), [current agent-demo context](agent-demo.md), and [About notes](about.md). Current source definitions and freshly evaluated results take precedence over older example numbers in planning documents.
