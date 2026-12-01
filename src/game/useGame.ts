import { useCallback, useRef, useState } from 'react';
import { createSession } from '../core/engine';
import { DEFAULT_MAZE } from '../core/maze';
import type { Action, GameSession, Maze } from '../core/types';

export function useGame() {
  const session = useRef<GameSession | null>(null);
  if (!session.current) session.current = createSession(DEFAULT_MAZE, 353);
  const [observation, setObservation] = useState(() => session.current!.getObservation());
  const [seed, setSeed] = useState(353);

  const move = useCallback((action: Action) => {
    const result = session.current!.step(action);
    if (result.accepted) setObservation(result.observation);
  }, []);

  const reset = useCallback((nextSeed: number, maze: Maze = session.current!.getObservation().maze) => {
    session.current = createSession(maze, nextSeed);
    setSeed(nextSeed);
    setObservation(session.current.getObservation());
  }, []);

  return { observation, seed, move, reset };
}
