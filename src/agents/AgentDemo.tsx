import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSession, sampleDoorOutcomes } from '../core/engine';
import type { Maze } from '../core/types';
import { PRESETS, withProbabilities } from '../core/presets';
import type { BfsStrategyId } from './planner';
import { AgentRun } from './runner';
import AgentCard from './AgentCard';
import DoorOverview from './DoorOverview';
import Experiment from './Experiment';
import './agents.css';

interface Configuration { maze: Maze; seed: number; threshold: number }
const initialConfiguration: Configuration = { maze: PRESETS[0].maze, seed: 1, threshold: 0.7 };
function comparison(config: Configuration, baseline: BfsStrategyId): AgentRun[] {
  return [baseline, 'mdp' as const].map(strategy => new AgentRun(config.maze, strategy, config.threshold,
    createSession(config.maze, config.seed)));
}

export default function AgentDemo({ active }: { active: boolean }) {
  const [config, setConfig] = useState(initialConfiguration);
  const [baseline, setBaseline] = useState<BfsStrategyId>('optimistic');
  const outcomes = useMemo(() => sampleDoorOutcomes(config.maze, config.seed), [config]);
  const runs = useRef<AgentRun[] | null>(null);
  if (!runs.current) runs.current = comparison(initialConfiguration, baseline);
  const [views, setViews] = useState(() => runs.current!.map(run => run.view()));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [showPath, setShowPath] = useState(true);
  const [layoutIndex, setLayoutIndex] = useState(0);
  const [seedInput, setSeedInput] = useState('1');
  const [probabilities, setProbabilities] = useState(PRESETS[0].maze.doors.map(d => d.probability));
  const [threshold, setThreshold] = useState(0.7);
  const [error, setError] = useState('');
  const pending = PRESETS[layoutIndex].maze.id !== config.maze.id || seedInput !== String(config.seed)
    || threshold !== config.threshold || probabilities.some((p, i) => p !== config.maze.doors[i]?.probability);
  const finished = views.every(v => v.observation.complete || v.error);
  const restart = (next = config, nextBaseline = baseline) => {
    setRunning(false); runs.current = comparison(next, nextBaseline); setViews(runs.current.map(run => run.view())); setError('');
  };
  const advance = useCallback(() => {
    try {
      runs.current!.forEach(run => run.advance());
      const next = runs.current!.map(run => run.view());
      setViews(next);
      if (next.every(v => v.observation.complete || v.error)) setRunning(false);
    } catch (e) { setRunning(false); setError(e instanceof Error ? e.message : 'Planning failed.'); }
  }, []);
  useEffect(() => { if (!active) setRunning(false); }, [active]);
  useEffect(() => {
    if (!running || !active || pending) return;
    const current = runs.current;
    const timer = setInterval(() => { if (runs.current === current) advance(); }, 1000 / speed);
    return () => clearInterval(timer);
  }, [running, speed, active, pending, advance]);

  const status = error || (pending ? 'Setup changed. Apply it to start a new comparison.'
    : finished ? 'Both agents have finished.'
      : 'One step advances every unfinished agent. Dashed lines show planned routes.');
  const configKey = JSON.stringify([config.maze.id, config.maze.doors.map(d => d.probability), config.seed, config.threshold]);
  return <section className="agent-demo" aria-label="Agent demonstration">
    <div className="demo-heading"><p className="eyebrow">02 / AGENT DEMONSTRATIONS</p>
      <h1 className="demo-question">When is an uncertain shortcut worth checking?</h1></div>

    <div className="demo-workspace">
      <div className="agent-grid">
        <AgentCard strategy={baseline} run={views[0]} running={running} showPath={showPath}
          onStrategyChange={strategy => { setBaseline(strategy); restart(config, strategy); }} />
        <AgentCard strategy="mdp" run={views[1]} running={running} showPath={showPath} />
      </div>
      <aside className="demo-controls" aria-label="Comparison controls">
    <form className="demo-config" aria-labelledby="setup-title" onSubmit={e => {
      e.preventDefault();
      const seed = Number(seedInput);
      if (!/^\d+$/.test(seedInput) || !Number.isInteger(seed) || seed > 0xffffffff) { setError('Seed must be a whole number from 0 to 4294967295.'); return; }
      const next = { maze: withProbabilities(PRESETS[layoutIndex].maze, probabilities), seed, threshold };
      setSeedInput(String(seed)); setConfig(next); restart(next);
    }}>
      <div className="control-panel-heading"><h2 id="setup-title">Comparison setup</h2></div>
      <div className="demo-config-row">
        <div className="layout-choice"><label htmlFor="maze-layout">Maze layout</label>
          <select id="maze-layout" value={layoutIndex} onChange={e => {
            const index = Number(e.target.value); setLayoutIndex(index);
            setProbabilities(PRESETS[index].maze.doors.map(d => d.probability)); setRunning(false);
          }}>{PRESETS.map((preset, index) => <option key={preset.maze.id} value={index}>{preset.maze.name}</option>)}</select>
        </div>
        <div className="setup-technical"><label htmlFor="demo-seed">Seed</label>
          <input id="demo-seed" aria-label="Episode seed" value={seedInput} onChange={e => { setSeedInput(e.target.value); setRunning(false); }} inputMode="numeric" aria-invalid={!!error} aria-describedby="seed-purpose" />
          <span id="seed-purpose">For reproducibility</span>
        </div>
        <button className="button primary apply-setup" type="submit">Apply setup</button>
      </div>
      <details className="demo-parameters"><summary>Probabilities &amp; threshold</summary><p className="layout-description">{PRESETS[layoutIndex].description}</p><div className="parameter-grid">
        {PRESETS[layoutIndex].maze.doors.map((door, i) => <label key={`${layoutIndex}-${door.id}`}>Door {door.id} open <output>{Math.round(probabilities[i] * 100)}%</output><input type="range" min="0" max="100" step="5" value={Math.round(probabilities[i] * 100)} onChange={e => {
          setProbabilities(current => current.map((p, j) => i === j ? Number(e.target.value) / 100 : p)); setRunning(false);
        }} /></label>)}
        <label>Threshold strategy <output>{Math.round(threshold * 100)}%</output><input type="range" min="0" max="100" step="5" value={Math.round(threshold * 100)} onChange={e => { setThreshold(Number(e.target.value) / 100); setRunning(false); }} /></label>
      </div></details>
    </form>

    <section className="demo-playback" aria-label="Simulation controls">
      <h2>Simulation</h2>
      <div className="demo-playback-buttons">
        <button className="button primary" disabled={pending || finished || !!error} onClick={() => setRunning(value => !value)}>{running ? 'Pause' : 'Run'}</button>
        <button className="button secondary" disabled={running || pending || finished || !!error} onClick={advance}>Step</button>
        <button className="button secondary" onClick={() => restart()}>Restart</button>
      </div>
      <div className="demo-speed"><label htmlFor="playback-speed">Speed</label><input id="playback-speed" type="range" min="1" max="10" step="1" value={speed} aria-valuetext={`${speed} ${speed === 1 ? 'step' : 'steps'} per second`} onChange={e => setSpeed(Number(e.target.value))} /><output htmlFor="playback-speed">{speed} {speed === 1 ? 'step' : 'steps'}/s</output></div>
      <label className="path-toggle"><input type="checkbox" checked={showPath} onChange={e => setShowPath(e.target.checked)} />Planned paths</label>
      <p className={`demo-notice ${error ? 'demo-error' : ''}`} role="status">{status}</p>
    </section>
      <DoorOverview maze={config.maze} outcomes={outcomes} />
      </aside>
    </div>
    <p className="demo-caption">Same layout and hidden outcomes. Each agent learns independently. Switching the BFS strategy restarts both agents. Expected remaining steps are computed only by the MDP planner.</p>
    <Experiment maze={config.maze} seed={config.seed} threshold={config.threshold} configKey={configKey} />
  </section>;
}
