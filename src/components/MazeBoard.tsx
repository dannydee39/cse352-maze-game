import { useId, useLayoutEffect, useRef, useState } from 'react';
import { edgeKey } from '../core/types';
import type { Observation } from '../core/types';
import DoorMarker, { DOOR_MARKER_SIZE } from './DoorMarker';

const CELL = 48;
const PAD = 20;

export default function MazeBoard({ observation, path = [], doorMarkerSize = 34 }: {
  observation: Observation; path?: readonly number[]; doorMarkerSize?: number;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const { maze, position, visited, knowledge, complete } = observation;
  const { size } = maze;
  const span = size * CELL + PAD * 2;
  const svgRef = useRef<SVGSVGElement>(null);
  const [markerScale, setMarkerScale] = useState(1);
  useLayoutEffect(() => {
    const svg = svgRef.current!;
    const resize = () => {
      const { width, height } = svg.getBoundingClientRect();
      const mazeScale = Math.min(width, height) / span;
      // SVG letterboxing scales the map; keep door labels readable in screen pixels.
      if (mazeScale > 0) setMarkerScale(doorMarkerSize / (DOOR_MARKER_SIZE * mazeScale));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [span, doorMarkerSize]);
  const corridors = new Set(maze.corridors.map(([a, b]) => edgeKey(a, b)));
  const doorEdges = new Set(maze.doors.map(d => edgeKey(...d.edge)));
  const center = (cell: number) => [PAD + (cell % size + 0.5) * CELL, PAD + (Math.floor(cell / size) + 0.5) * CELL];
  const walls: React.ReactNode[] = [];
  for (let cell = 0; cell < size * size; cell++) {
    const x = PAD + cell % size * CELL;
    const y = PAD + Math.floor(cell / size) * CELL;
    if (cell % size < size - 1 && !corridors.has(edgeKey(cell, cell + 1)) && !doorEdges.has(edgeKey(cell, cell + 1))) {
      walls.push(<line key={`e${cell}`} x1={x + CELL} y1={y} x2={x + CELL} y2={y + CELL} />);
    }
    if (cell < size * (size - 1) && !corridors.has(edgeKey(cell, cell + size)) && !doorEdges.has(edgeKey(cell, cell + size))) {
      walls.push(<line key={`s${cell}`} x1={x} y1={y + CELL} x2={x + CELL} y2={y + CELL} />);
    }
  }
  const [px, py] = center(position);
  const [sx, sy] = center(maze.start);
  const [ex, ey] = center(maze.exit);
  return <svg ref={svgRef} className="maze" viewBox={`0 0 ${span} ${span}`} role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
    <title id={titleId}>{maze.name} maze</title>
    <desc id={descriptionId}>{size} by {size} maze. Current position: row {Math.floor(position / size) + 1}, column {position % size + 1}. Exit: row {Math.floor(maze.exit / size) + 1}, column {maze.exit % size + 1}. {maze.doors.map(door => `Door ${door.id}: ${Math.round(door.probability * 100)}% chance of opening, ${knowledge[door.id]}.`).join(' ')}</desc>
    <rect className="maze-floor" x={PAD} y={PAD} width={size * CELL} height={size * CELL} />
    {visited.map(cell => { const [x, y] = center(cell); return <rect key={cell} className="visited-cell" x={x - CELL / 2 + 2} y={y - CELL / 2 + 2} width={CELL - 4} height={CELL - 4} rx="3" />; })}
    {path.length > 1 && <polyline className="planned-path" points={path.map(cell => center(cell).join(',')).join(' ')} />}
    <text className="room-label" x={sx} y={sy + 4} textAnchor="middle">S</text>
    <rect className="exit-marker" x={ex - 12} y={ey - 12} width="24" height="24" rx="3" />
    <text className="exit-label" x={ex} y={ey + 4} textAnchor="middle">E</text>
    <g className="maze-walls"><rect x={PAD} y={PAD} width={size * CELL} height={size * CELL} rx="1" />{walls}</g>
    {maze.doors.map(door => {
      const [a, b] = door.edge;
      const [ax, ay] = center(a); const [bx, by] = center(b);
      const x = (ax + bx) / 2; const y = (ay + by) / 2;
      const vertical = Math.abs(a - b) === 1;
      return <DoorMarker key={door.id} door={door} status={knowledge[door.id]}
        x={x} y={y} vertical={vertical} scale={markerScale} />;
    })}
    <circle className={`player-halo ${complete ? 'complete' : ''}`} cx={px} cy={py} r="15" />
    <circle className="player" cx={px} cy={py} r="8" />
  </svg>;
}
