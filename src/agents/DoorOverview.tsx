import type { Maze } from '../core/types';

/** Observer-only information. Never passed to an AgentCard or planner. */
export default function DoorOverview({ maze, outcomes }: {
  maze: Maze; outcomes: Readonly<Record<string, boolean>>;
}) {
  return <aside className="demo-door-panel" aria-label="Door probabilities and actual states">
    <section className="shared-doors" aria-labelledby="shared-doors-title">
      <div className="door-overview-heading"><h2 id="shared-doors-title">Doors</h2><span>Spectator view</span></div>
      <div className="shared-door-list">{maze.doors.map(door => {
        const status = outcomes[door.id] ? 'open' : 'closed';
        return <div className={`shared-door-row ${status}`} key={door.id}>
          <strong>Door {door.id}</strong><span title="Chance of opening">{Math.round(door.probability * 100)}%</span>
          <span className="actual-door-state">{status === 'open' ? 'Open' : 'Closed'}</span>
        </div>;
      })}</div>
      <p className="sr-only">Actual states are visible only to spectators. Agents discover them when they reach a door.</p>
    </section>
  </aside>;
}
