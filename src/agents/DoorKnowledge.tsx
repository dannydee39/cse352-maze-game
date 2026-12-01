import type { Observation } from '../core/types';

export default function DoorKnowledge({ observation }: { observation: Observation }) {
  return <section className="agent-knowledge" aria-label="This agent's door knowledge">
      <h3>Knowledge</h3>
      <div className="knowledge-list">{observation.maze.doors.map(door => {
        const status = observation.knowledge[door.id];
        return <div className={`knowledge-row ${status}`} key={door.id}>
          <span className={`door-chip ${status}`} aria-hidden="true">{status === 'unknown' ? '?' : status === 'open' ? '○' : '×'}</span>
          <strong>Door {door.id}</strong><span className="knowledge-status">{status}</span>
        </div>;
      })}</div>
    </section>;
}
