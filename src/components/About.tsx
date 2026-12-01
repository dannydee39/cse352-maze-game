export default function About() {
  return <section className="about" aria-labelledby="about-title">
    <p className="eyebrow">03 / ABOUT THE PROJECT</p>
    <h1 id="about-title">About this project</h1>
    <div className="about-context">
      <p>This project began as a dungeon crawler where an agent would collect keys, unlock corridors, and find an exit. Keys would make backtracking meaningful because returning to a room with a key could open up a new route. I also wanted to visualize different search algorithms tackling the same dungeon.</p>
      <p>As I refined the idea, I became more interested in how an agent should handle uncertainty. I considered risky shortcuts, slippery crossings, and unreliable lifts. Those designs led to a more specific question. When should an agent spend time investigating a possible shortcut, knowing it might have to turn back?</p>
      <p>The game became an 8×8 grid maze inspired by the Canadian Traveller Problem. The agent knows the layout and the probability that each special door is open. Each door’s status is sampled once per run and stays fixed, but the agent discovers it only upon reaching an adjacent cell. A route that avoids every door guarantees that the exit is reachable. Each move costs one step, and the objective is to minimize expected steps to the exit.</p>
      <p>I initially considered an exact decision tree that would branch over possible door discoveries. The final solver uses a <strong>belief-state Markov decision process</strong>, or belief-state MDP. Its state records the agent’s position and its knowledge of the doors. An unknown door has a probability of being open. Once observed, its status becomes known. The solver uses that information to evaluate future choices and adapt its route after each discovery.</p>
      <p>The result preserves the original interest in search and backtracking while giving them a clear purpose. Walking toward a door can reveal information that changes the best route. The visualization lets viewers watch those discoveries happen and see how the agent’s decisions respond.</p>
    </div>
    <p className="intro">The map is known; door outcomes are hidden. Which strategy reaches the exit in the fewest expected steps?</p>

    <aside className="about-takeaway" aria-label="Main takeaway">
      <span className="label">THE TAKEAWAY</span>
      <p>A door’s opening probability is only part of the decision. The cost of checking it and backtracking matters too.</p>
    </aside>

    <div className="about-grid">
      <article aria-labelledby="about-model">
        <h2 id="about-model">The model &amp; state</h2>
        <ul>
          <li>An 8 × 8 graph: rooms are nodes; corridors and doors are edges.</li>
          <li>Each move costs one step. A door-free route always exists.</li>
          <li>Doors are sampled independently and stay fixed for an episode. Reaching either side reveals their status for free.</li>
        </ul>
        <p>The agent knows the map and probabilities. Its decision state combines location with remembered door knowledge:</p>
        <pre className="about-code" aria-label="Example decision state"><code>{`{ position: 10, knowledge: {
  A: 'closed', B: 'unknown'
} }`}</code></pre>
      </article>

      <article aria-labelledby="about-strategies">
        <h2 id="about-strategies">Four ways to choose</h2>
        <ul>
          <li><strong>Cautious BFS:</strong> avoid unknown doors.</li>
          <li><strong>Optimistic BFS:</strong> assume unknown doors are open.</li>
          <li><strong>Threshold BFS:</strong> try doors whose odds meet a cutoff.</li>
          <li><strong>Belief-state MDP:</strong> minimize expected total steps.</li>
        </ul>
        <p>The MDP uses location and door knowledge as its state. Unknown doors retain their opening probabilities; revealed doors become certain.</p>
        <p>Exact dynamic programming uses BFS to reach discoveries, weights their possible outcomes, and caches repeated decisions.</p>
        <p className="about-equation">Check cost = travel to door + p × remaining if open + (1 − p) × remaining if closed.</p>
      </article>

      <article className="about-implementation" aria-labelledby="about-implementation">
        <h2 id="about-implementation">Implementation tweaks &amp; tradeoffs</h2>
        <div className="about-tweaks">
          <div>
            <h3>A probability cutoff</h3>
            <p>At a 70% cutoff, rejecting a 50% door helps on <strong>Expensive to check</strong>: 17 expected steps versus optimistic BFS’s 20. The same cutoff hurts on <strong>Cheap to check</strong>: 17 versus 15. Probability alone misses the cost of a failed check.</p>
          </div>
          <div>
            <h3>Doors worth investigating</h3>
            <p>Earlier layouts revealed doors along the safe route or offered little shortcut benefit. Moving useful doors off that route made information gathering a real choice. These curated layouts expose the tradeoff; broader claims would need a larger maze benchmark.</p>
          </div>
          <div>
            <h3>Search between discoveries</h3>
            <p>BFS finds paths to the next reveal or exit. Recursing only at discoveries avoids corridor cycles; caching room-and-knowledge states reuses solved decisions. The cost is extra memory, and more doors still grow the state space exponentially.</p>
          </div>
          <div>
            <h3>Experiments in a Web Worker</h3>
            <p>Batch evaluation runs off the interface thread, keeping controls responsive. This adds message passing and cancellation logic: changing the setup must stop old work so results from different configurations never get mixed.</p>
          </div>
        </div>
      </article>

      <article aria-labelledby="about-results">
        <h2 id="about-results">One result</h2>
        <p>The courtyard · A 65% · B 40% · threshold 70%</p>
        <table className="about-results">
          <caption className="sr-only">Exact probability-weighted steps on The courtyard</caption>
          <thead><tr><th scope="col">Strategy</th><th scope="col">Expected steps</th></tr></thead>
          <tbody>
            <tr><th scope="row">Cautious BFS</th><td>26.00</td></tr>
            <tr><th scope="row">Optimistic BFS</th><td>30.90</td></tr>
            <tr><th scope="row">Threshold BFS</th><td>26.00</td></tr>
            <tr className="about-best-result"><th scope="row">Belief-state MDP</th><td>23.50</td></tr>
          </tbody>
        </table>
        <p>Accounting for discovery and backtracking saves steps in expectation. The MDP can match simpler strategies, and need not win each episode.</p>
      </article>

      <article aria-labelledby="about-reproduce">
        <h2 id="about-reproduce">Reproduce it</h2>
        <ol>
          <li>In <strong>Agent Demo</strong>, select <strong>The courtyard</strong>. Set A to 65%, B to 40%, threshold to 70%, and seed to 1. Apply setup.</li>
          <li>Choose 1,000 episodes and <strong>Run experiment</strong>. Exact weighted results reproduce the table; seeded sample averages approximate it.</li>
          <li>Download the CSV to keep the configuration and results. Reusing the seed repeats the sampled episodes for every strategy.</li>
        </ol>
        <details className="about-local">
          <summary>Source &amp; local setup</summary>
          <p><a href="https://github.com/dannydee39/cse352-maze-game">Clone the GitHub repository</a>, use Node.js 22, then run:</p>
          <pre className="about-code"><code>{`npm ci
npm run dev
# Verify the engine and planner:
npm test
npm run build`}</code></pre>
          <p>React + TypeScript + Vite; the engine and planners run entirely in the browser.</p>
        </details>
      </article>
    </div>
    <p className="about-footnote">These results assume known probabilities, independent fixed doors, and exact observations. Planning times vary by device.</p>
  </section>;
}
