// Static MathML typesets the equation without adding a client-side math library.
const investigateEquation = String.raw`<math xmlns="http://www.w3.org/1998/Math/MathML" display="block" aria-label="Q of state s and investigate A equals L plus p A times V of s open plus one minus p A times V of s closed">
  <semantics>
    <mrow>
      <mi>Q</mi><mo>(</mo><mi>s</mi><mo>,</mo><mtext>investigate A</mtext><mo>)</mo>
      <mo>=</mo><mi>L</mi><mo>+</mo>
      <msub><mi>p</mi><mi>A</mi></msub><mi>V</mi><mo>(</mo><msub><mi>s</mi><mtext>open</mtext></msub><mo>)</mo>
      <mo>+</mo><mo>(</mo><mn>1</mn><mo>−</mo><msub><mi>p</mi><mi>A</mi></msub><mo>)</mo>
      <mi>V</mi><mo>(</mo><msub><mi>s</mi><mtext>closed</mtext></msub><mo>)</mo>
    </mrow>
    <annotation encoding="application/x-tex">Q(s,\text{investigate A}) = L + p_A V(s_{\text{open}}) + (1-p_A)V(s_{\text{closed}})</annotation>
  </semantics>
</math>`;

export default function About() {
  return <section className="about" aria-labelledby="about-title">
    <header className="about-opening">
      <p className="eyebrow">03 / ABOUT THE PROJECT</p>
      <h1 id="about-title">About this project</h1>
      <p>This project went through several game ideas before landing on a modified Canadian Traveller Problem. As I refined the idea, I became most interested in how an agent should handle uncertainty in an otherwise simple environment.</p>
      <p>Finding a shortest path through a fully known maze is straightforward with BFS. But how should an agent respond when some paths are uncertain? The game became an 8×8 grid maze inspired by the Canadian Traveller Problem, with doors serving as uncertain edges.</p>
    </header>

    <div className="about-grid">
      <section aria-labelledby="about-stack">
        <h2 id="about-stack">Tech stack</h2>
        <p>Built with React, TypeScript, Vite, and SVG. I chose TypeScript so the game engine, agent simulations, and interface could share the same data types and movement rules.</p>
        <p>Everything runs locally in the visitor’s browser, including the model simulations; no simulation server is needed.</p>
      </section>

      <section aria-labelledby="about-solving">
        <h2 id="about-solving">Solving</h2>
        <p>The agent knows the maze layout and the probability that each door is open. Its objective is to minimize <strong>expected steps to the exit</strong>.</p>
        <ul>
          <li>Each door’s status is sampled once per run and stays fixed.</li>
          <li>Reaching either adjacent cell reveals whether it is open or closed.</li>
          <li>Observing a door is free, but getting to it can be costly.</li>
        </ul>
        <p className="about-question">When is an uncertain shortcut worth investigating?</p>
      </section>

      <section aria-labelledby="about-state">
        <h2 id="about-state">State</h2>
        <p>The maze is stored as an 8×8 graph. The agent’s decision state combines its current location with remembered door knowledge: <strong>unknown, open, or closed</strong>.</p>
        <p>Returning to the same room with new knowledge can change its next decision.</p>
      </section>

      <section aria-labelledby="about-baselines">
        <h2 id="about-baselines">Baseline models</h2>
        <p>Three deterministic BFS strategies provide a comparison:</p>
        <ul>
          <li><strong>Cautious BFS</strong> avoids unknown doors.</li>
          <li><strong>Optimistic BFS</strong> finds a shortest route assuming unknown doors are open, pursuing shortcuts when they shorten that route.</li>
          <li><strong>Threshold BFS</strong> allows unknown doors on a route only when their opening odds meet a cutoff.</li>
        </ul>
        <p>All three update their routes as doors are revealed.</p>
      </section>

      <section className="about-wide" aria-labelledby="about-mdp">
        <h2 id="about-mdp">Belief-state MDP</h2>
        <p>The intelligent solver uses a <strong>belief-state Markov decision process</strong>, or belief-state MDP. Its state records location and door knowledge. Unknown doors retain their opening probabilities; revealed doors become certain.</p>
        <p>Exact dynamic programming uses BFS to reach discoveries, weights their possible outcomes, and caches repeated decisions. For example, the expected cost of investigating Door A is:</p>
        <div className="about-equation" dangerouslySetInnerHTML={{ __html: investigateEquation }} />
        <dl className="about-equation-key">
          <div><dt>L</dt><dd>Steps needed to reach the discovery.</dd></div>
          <div><dt>p<sub>A</sub></dt><dd>Probability that Door A is open.</dd></div>
          <div><dt>V</dt><dd>Minimum expected remaining steps after observing the outcome, including any backtracking.</dd></div>
        </dl>
        <p>At a chance node, the solver combines the open and closed branches into one probability-weighted expected cost. At a decision node, it chooses the option with the lowest cost. This lets it compare an uncertain shortcut with other routes before committing to it.</p>
      </section>

      <section className="about-wide" aria-labelledby="about-solver">
        <h2 id="about-solver">Solver</h2>
        <ol className="about-solver-steps">
          <li><strong>Read</strong> the agent’s current position and door knowledge.</li>
          <li><strong>Search</strong> with BFS through known routes to find the next possible discoveries or the exit.</li>
          <li><strong>Evaluate</strong> each option: travel cost plus the weighted cost of its possible outcomes. Reuse cached answers for repeated states.</li>
          <li><strong>Choose</strong> the lowest expected cost and execute one move.</li>
          <li><strong>Update</strong> knowledge when a door is revealed, then repeat until the exit is reached.</li>
        </ol>
      </section>

      <section aria-labelledby="about-results">
        <h2 id="about-results">One result</h2>
        <p className="about-result-config">The courtyard · Door A 65% · Door B 40% · threshold 70%</p>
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
        <p>Accounting for discovery and backtracking saves steps in expectation. The MDP can match simpler strategies and does not need to win every individual episode.</p>
      </section>

      <section aria-labelledby="about-reproduce">
        <h2 id="about-reproduce">Reproduce it</h2>
        <ol>
          <li>In <strong>Agent Demo</strong>, select <strong>The courtyard</strong>. Set A to 65%, B to 40%, threshold to 70%, and seed to 1. Choose <strong>Apply setup</strong>.</li>
          <li>Choose <strong>1,000 episodes</strong> and <strong>Run experiment</strong>.</li>
          <li>Select <strong>Exact weighted results</strong> to reproduce the table. <strong>Seeded sample averages</strong> approximate those expectations using repeatable episodes.</li>
        </ol>
      </section>

      <section className="about-wide about-conclusion" aria-labelledby="about-conclusion">
        <h2 id="about-conclusion">Conclusion</h2>
        <p>This compact belief state is enough to represent the uncertainty in the game. Under its rules—known probabilities, independent doors that stay fixed, and exact observations—the MDP finds an exact policy for minimizing expected steps through dynamic programming.</p>
        <p>A shorter route on the map is not always the cheaper policy. Pursuing an uncertain door requires considering both its opening probability and the risk and reward of investigating it. The MDP accounts for those consequences instead of relying only on deterministic assumptions or a probability cutoff.</p>
        <p className="about-signoff">I hope this is an interesting, though simple, exploration into why making good decisions under uncertainty requires understanding both the odds and the cost of finding out. Thanks for reading!</p>
      </section>
    </div>
  </section>;
}
