import { useEffect, useRef, useState } from 'react';
import type { Action } from '../core/types';
import { PRESETS } from '../core/presets';
import { useGame } from './useGame';
import MazeBoard from '../components/MazeBoard';

type Game = ReturnType<typeof useGame>;
const keys: Record<string, Action> = { ArrowUp: 'north', ArrowRight: 'east', ArrowDown: 'south', ArrowLeft: 'west', w: 'north', d: 'east', s: 'south', a: 'west' };
const movementKeys = { north: 'W', west: 'A', south: 'S', east: 'D' };

export default function Playable({ game }: { game: Game }) {
  const { observation, seed, move, reset } = game;
  const boardRef = useRef<HTMLDivElement>(null);
  const [seedInput, setSeedInput] = useState(String(seed));
  const [error, setError] = useState('');
  useEffect(() => { setSeedInput(String(seed)); }, [seed]);
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLElement && event.target.closest('input, textarea, select, a, [role="tab"], .seed-form button, [contenteditable="true"]')) return;
      const action = keys[event.key] ?? keys[event.key.toLowerCase()];
      if (action && !observation.complete) {
        event.preventDefault();
        // Gameplay owns keyboard focus, rather than the last clicked reset button.
        boardRef.current?.focus({ preventScroll: true });
        move(action);
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [move, observation.complete]);

  return <>
    <div className="page-heading"><p className="eyebrow">01 / PLAY THE MAZE</p></div>
    <div className="play-layout">
      <section className="board-panel" aria-label="Playable maze">
        <div className="board-header">
          <label className="sr-only" htmlFor="play-maze-layout">Playable maze layout</label>
          <select id="play-maze-layout" value={observation.maze.id} onChange={event => {
            const preset = PRESETS.find(option => option.maze.id === event.target.value);
            if (preset) { setError(''); setSeedInput(String(seed)); reset(seed, preset.maze); }
          }}>{PRESETS.map(preset => <option key={preset.maze.id} value={preset.maze.id}>{preset.maze.name}</option>)}</select>
        </div>
        <div className="board-surface" ref={boardRef} tabIndex={0} aria-label="Maze controls. Use arrow keys or W A S D to move."><MazeBoard observation={observation} /></div>
        <div className="board-footer"><span><i className="legend-player" /> You</span><span><i className="legend-exit">E</i> Exit</span><span><i className="legend-visited" /> Explored</span><span className="board-position">R{Math.floor(observation.position / observation.maze.size) + 1} · C{observation.position % observation.maze.size + 1}</span></div>
      </section>
      <aside className="sidebar" aria-label="Game status and controls">
        <div className="stats"><div><span className="label">STEPS TAKEN</span><strong>{String(observation.steps).padStart(2, '0')}</strong></div><div><span className="label">DOORS FOUND</span><strong>{Object.values(observation.knowledge).filter(s => s !== 'unknown').length}<small> / {observation.maze.doors.length}</small></strong></div></div>
        <section className="sidebar-section"><h2>Door probabilities</h2><div className="door-list">{observation.maze.doors.map(door => <div className="door-row" key={door.id}><span className={`door-chip ${observation.knowledge[door.id]}`}>{observation.knowledge[door.id] === 'unknown' ? '?' : observation.knowledge[door.id] === 'open' ? '○' : '×'}</span><div><strong>Door {door.id}</strong><span>{Math.round(door.probability * 100)}% chance open</span></div><span className={`door-status ${observation.knowledge[door.id]}`}>{observation.knowledge[door.id]}</span></div>)}</div></section>
        <section className="sidebar-section controls" aria-label="Move with W A S D or arrow keys"><div className="direction-pad" aria-hidden="true">{(['north', 'west', 'south', 'east'] as const).map(action => <kbd key={action} className={`direction direction-${action}`}>{movementKeys[action]}</kbd>)}</div></section>
        <p className="sr-only" role="status" aria-live="polite">{observation.complete ? `Exit reached in ${observation.steps} steps.` : ''}</p>
        <div className="reset-controls"><button className="button primary" onClick={() => { setError(''); reset(crypto.getRandomValues(new Uint32Array(1))[0]); }}>New expedition</button><button className="button secondary" onClick={() => { setError(''); reset(seed); }}>Replay this seed</button></div>
        <form className="seed-form" onSubmit={e => { e.preventDefault(); const n = Number(seedInput); if (!/^\d+$/.test(seedInput) || !Number.isInteger(n) || n > 0xffffffff) { setError('Enter a whole number from 0 to 4294967295.'); return; } setError(''); reset(n); }}><label htmlFor="seed">EPISODE SEED</label><div><input id="seed" value={seedInput} onChange={e => setSeedInput(e.target.value)} inputMode="numeric" aria-describedby={error ? 'seed-error' : 'seed-hint'} aria-invalid={!!error} /><button type="submit">Load</button></div>{error ? <p id="seed-error" className="error" role="alert">{error}</p> : <p id="seed-hint">Same maze and seed, same doors. A new expedition rerolls them.</p>}</form>
      </aside>
    </div>
  </>;
}
