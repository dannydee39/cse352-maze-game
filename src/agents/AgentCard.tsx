import MazeBoard from '../components/MazeBoard';
import { STRATEGIES } from './planner';
import type { BfsStrategyId, StrategyId } from './planner';
import type { RunView } from './runner';
import { STRATEGY_DETAILS } from './strategyDetails';
import DoorKnowledge from './DoorKnowledge';

interface Props {
  strategy: StrategyId; run: RunView; running: boolean; showPath: boolean;
  onStrategyChange?: (strategy: BfsStrategyId) => void;
}

export default function AgentCard({ strategy, run, running, showPath, onStrategyChange }: Props) {
  const { observation, decision, error } = run;
  const status = error ? 'Failed' : observation.complete ? 'Complete' : running ? 'Running' : observation.steps ? 'Paused' : 'Ready';
  const details = STRATEGY_DETAILS[strategy];
  return <section className="agent-card" aria-labelledby={`agent-${strategy}-title`}>
    <div className="agent-card-header">
      <h2 id={`agent-${strategy}-title`} className={onStrategyChange ? 'sr-only' : undefined}>{details.title}</h2>
      {onStrategyChange && <select aria-label="Comparison strategy" aria-describedby={`agent-${strategy}-description`}
        value={strategy} onChange={event => onStrategyChange(event.target.value as BfsStrategyId)}>
        {STRATEGIES.filter(option => option.id !== 'mdp').map(option =>
          <option key={option.id} value={option.id}>{STRATEGY_DETAILS[option.id].title}</option>)}
      </select>}
      <p id={`agent-${strategy}-description`} title={details.description}>{details.description}</p>
    </div>
    <div className="agent-visual"><div className="agent-maze"><MazeBoard observation={observation} path={showPath ? decision.path : []} doorMarkerSize={30} /></div></div>
    <div className="agent-footer" aria-label="Agent statistics and knowledge">
      <div className="agent-metrics" aria-label="Agent statistics">
        <span>Steps <strong>{observation.steps}</strong></span>
        <span title="Expected remaining steps">Expected <strong>{decision.expectedSteps === null ? '—' : decision.expectedSteps.toFixed(2)}</strong></span>
        <span className={`agent-status ${observation.complete ? 'agent-complete' : ''}`} title={error ?? decision.intention}>{status}</span>
        <span className="agent-intention" title={error ?? decision.intention}>{error ?? decision.intention}</span>
      </div>
      <DoorKnowledge observation={observation} />
    </div>
  </section>;
}
