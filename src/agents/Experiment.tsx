import { useEffect, useRef, useState } from 'react';
import type { Maze } from '../core/types';
import type { ExperimentResult, ResultRow } from './evaluation';
import { STRATEGIES } from './planner';

interface Props { maze: Maze; seed: number; threshold: number; configKey: string }
const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

function exportCsv(result: ExperimentResult) {
  const rows = [['implementation_version', 'mode', 'preset', 'seed', 'sample_trials', 'threshold', 'door_probabilities', 'long_trip_threshold', 'strategy', 'mean_steps', 'mean_initial_planning_ms', 'mean_total_planning_ms', 'long_trip_rate', 'completion_rate']];
  for (const mode of ['exact', 'sampled'] as const) for (const row of result[mode]) {
    rows.push(['0.1.0', mode, result.maze.id, String(result.seed), mode === 'sampled' ? String(result.trials) : '', String(result.threshold),
      result.maze.doors.map(d => `${d.id}=${d.probability}`).join(';'), String(result.longTripThreshold), row.strategy, String(row.meanSteps ?? ''), String(row.meanInitialPlanningMs),
      String(row.meanPlanningMs), String(row.longTripRate), String(row.completionRate)]);
  }
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(cell => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n')], { type: 'text/csv' }));
  const link = document.createElement('a'); link.href = url; link.download = `dungeon-${result.maze.id}-${result.seed}.csv`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Experiment({ maze, seed, threshold, configKey }: Props) {
  const [trials, setTrials] = useState(100);
  const [result, setResult] = useState<ExperimentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState<'exact' | 'sampled'>('exact');
  const workerRef = useRef<Worker | null>(null);
  useEffect(() => {
    workerRef.current?.terminate(); workerRef.current = null;
    setBusy(false); setResult(null); setMessage('');
    return () => { workerRef.current?.terminate(); workerRef.current = null; };
  }, [configKey]);

  const run = () => {
    workerRef.current?.terminate();
    setBusy(true); setMessage('Evaluating all four strategies…'); setResult(null);
    try {
      const worker = new Worker(new URL('./evaluation.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent<{ result?: ExperimentResult; error?: string }>) => {
        if (workerRef.current !== worker) return;
        setResult(event.data.result ?? null); setMessage(event.data.error ?? 'Evaluation complete.'); setBusy(false);
        worker.terminate(); workerRef.current = null;
      };
      worker.onerror = () => {
        if (workerRef.current !== worker) return;
        setMessage('Evaluation failed. Try restarting the experiment.'); setBusy(false);
        worker.terminate(); workerRef.current = null;
      };
      worker.postMessage({ maze, seed, threshold, trials });
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Cannot start evaluation.'); setBusy(false); }
  };
  const cancel = () => { workerRef.current?.terminate(); workerRef.current = null; setBusy(false); setMessage('Evaluation cancelled.'); };
  const rows: ResultRow[] | undefined = result?.[mode];
  return <section className="experiment" aria-labelledby="experiment-title">
    <div className="experiment-heading"><div><h2 id="experiment-title">Compare across episodes</h2><p>A single run illustrates a decision. Repeated runs measure the tradeoff.</p></div>
      <div className="experiment-actions"><label>Sample size<select value={trials} disabled={busy} onChange={e => setTrials(Number(e.target.value))}><option value={100}>100 episodes</option><option value={1000}>1,000 episodes</option></select></label>
        <button className="button primary" onClick={busy ? cancel : run}>{busy ? 'Cancel experiment' : 'Run experiment'}</button></div>
    </div>
    <p className="experiment-status" role="status">{message || 'Uses the applied preset, door probabilities, threshold, and episode seed.'}</p>
    {result && <>
      <div className="results-toolbar"><label>Results<select value={mode} onChange={e => setMode(e.target.value as 'exact' | 'sampled')}><option value="exact">Exact weighted results</option><option value="sampled">Seeded sample averages</option></select></label><button className="button secondary" onClick={() => exportCsv(result)}>Download CSV</button></div>
      <div className="results-scroll"><table><caption className="sr-only">{mode === 'exact' ? 'Exact probability-weighted evaluation' : 'Paired sampled evaluation'} for {result.maze.name}</caption>
        <thead><tr><th scope="col">Strategy</th><th scope="col">{mode === 'exact' ? 'Expected steps' : 'Mean steps'}</th><th scope="col">Planning / episode</th><th scope="col">Long trips</th><th scope="col">Completed</th></tr></thead>
        <tbody>{rows!.map(row => <tr key={row.strategy}><th scope="row">{STRATEGIES.find(s => s.id === row.strategy)!.name}</th><td>{row.meanSteps === null ? 'Failed' : row.meanSteps.toFixed(2)}</td><td>{row.meanPlanningMs < 0.01 ? '<0.01' : row.meanPlanningMs.toFixed(2)} ms</td><td>{percent(row.longTripRate)}</td><td>{percent(row.completionRate)}</td></tr>)}</tbody>
      </table></div>
      <p className="experiment-note">{mode === 'exact' ? `All ${result.configurations} positive-probability door configurations, weighted by their probabilities.` : `${result.trials} paired episodes, with seeds ${result.seed} through ${(result.seed + result.trials - 1) >>> 0} (unsigned 32-bit wrap). Sample averages can differ from exact expectations.`} Long trips take more than {result.longTripThreshold} steps, the shortest door-free route. Planning time is measured on this device with a fresh planner per episode and caching within each episode; animation and rendering are excluded. Small timings are noisy.</p>
    </>}
  </section>;
}
