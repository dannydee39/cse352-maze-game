# About this project

This project went through several game ideas before landing on a modified Canadian Traveller Problem. As I refined the idea, I became most interested in how an agent should handle uncertainty in an otherwise simple environment.

Finding a shortest path through a fully known maze is straightforward with BFS. But how should an agent respond when some paths are uncertain? The game became an 8×8 grid maze inspired by the Canadian Traveller Problem, with doors serving as uncertain edges.

## Tech stack

Built with React, TypeScript, Vite, and SVG. I chose TypeScript so the game engine, agent simulations, and interface could share the same data types and movement rules. Everything runs locally in the visitor's browser, including the model simulations; no simulation server is needed.

## Solving

The agent knows the maze layout and the probability that each door is open. Its objective is to minimize expected steps to the exit.

- Each door's status is sampled once per run and stays fixed.
- Reaching either adjacent cell reveals whether the door is open or closed.
- Observing a door is free, but getting to it can be costly.

This is the key question: **when is an uncertain shortcut worth investigating?**

## State

The maze is stored as an 8×8 graph. The agent's decision state combines its current location with remembered door knowledge: unknown, open, or closed. Returning to the same room with new knowledge can change its next decision.

## Baseline models

Three deterministic BFS strategies provide a comparison:

- **Cautious BFS** avoids unknown doors.
- **Optimistic BFS** finds a shortest route assuming unknown doors are open, pursuing shortcuts when they shorten that route.
- **Threshold BFS** allows unknown doors on a route only when their opening odds meet a cutoff.

All three update their routes as doors are revealed.

## Belief-state MDP

The intelligent solver uses a **belief-state Markov decision process**, or belief-state MDP. Its state records location and door knowledge. Unknown doors retain their opening probabilities; revealed doors become certain.

Exact dynamic programming uses BFS to reach discoveries, weights their possible outcomes, and caches repeated decisions. For example, the expected cost of investigating Door A is:

$$
Q(s,\text{investigate A}) = L + p_A V(s_{\text{open}}) + (1-p_A)V(s_{\text{closed}})
$$

- **L:** steps needed to reach the discovery.
- **p_A:** probability that Door A is open.
- **V:** the minimum expected remaining steps after observing the outcome, including any backtracking.

At a chance node, the solver combines the open and closed branches into one probability-weighted expected cost. At a decision node, it chooses the option with the lowest cost. This lets it compare an uncertain shortcut with other routes before committing to it.

## Solver

1. Read the agent's current position and door knowledge.
2. Use BFS through known routes to find the next possible discoveries or the exit.
3. Evaluate each option: travel cost plus the weighted cost of its possible outcomes. Reuse cached answers for repeated states.
4. Choose the lowest expected cost and execute one move.
5. Update knowledge when a door is revealed, then repeat until the exit is reached.

## One result

The courtyard · Door A 65% · Door B 40% · threshold 70%

| Strategy | Exact expected steps |
| --- | ---: |
| Cautious BFS | 26.00 |
| Optimistic BFS | 30.90 |
| Threshold BFS | 26.00 |
| Belief-state MDP | 23.50 |

Accounting for discovery and backtracking saves steps in expectation. The MDP can match simpler strategies and does not need to win every individual episode.

## Reproduce it

1. In **Agent Demo**, select **The courtyard**. Set A to 65%, B to 40%, threshold to 70%, and seed to 1. Choose **Apply setup**.
2. Choose **1,000 episodes** and **Run experiment**.
3. Select **Exact weighted results** to reproduce the table. **Seeded sample averages** approximate those expectations using repeatable episodes.

## Conclusion

This compact belief state is enough to represent the uncertainty in the game. Under its rules—known probabilities, independent doors that stay fixed, and exact observations—the MDP finds an exact policy for minimizing expected steps through dynamic programming.

A shorter route on the map is not always the cheaper policy. Pursuing an uncertain door requires considering both its opening probability and the risk and reward of investigating it. The MDP accounts for those consequences instead of relying only on deterministic assumptions or a probability cutoff.

I hope this is an interesting, though simple, exploration into why making good decisions under uncertainty requires understanding both the odds and the cost of finding out. Thanks for reading!
