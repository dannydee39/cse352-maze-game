import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ACTIONS, edgeKey, neighbor } from '../core/types';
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
  // Grid positions without rooms stay blank; door outcomes never affect this outline.
  const rooms = new Set([maze.start, maze.exit,
    ...maze.corridors.flatMap(([a, b]) => [a, b]), ...maze.doors.flatMap(door => [...door.edge])]);
  const center = (cell: number) => [PAD + (cell % size + 0.5) * CELL, PAD + (Math.floor(cell / size) + 0.5) * CELL];
  const walls: React.ReactNode[] = [];
  for (const cell of rooms) {
    const x = PAD + cell % size * CELL;
    const y = PAD + Math.floor(cell / size) * CELL;
    const sides = {
      north: [x, y, x + CELL, y], east: [x + CELL, y, x + CELL, y + CELL],
      south: [x, y + CELL, x + CELL, y + CELL], west: [x, y, x, y + CELL],
    };
    for (const action of ACTIONS) {
      const next = neighbor(cell, action, size);
      if (next !== null && (corridors.has(edgeKey(cell, next)) || doorEdges.has(edgeKey(cell, next)))) continue;
      // Draw a shared wall once, plus all boundaries against blank space or grid edges.
      if (next !== null && rooms.has(next) && next < cell) continue;
      const [x1, y1, x2, y2] = sides[action];
      walls.push(<line key={`${cell}-${action}`} x1={x1} y1={y1} x2={x2} y2={y2} />);
    }
  }
  const [px, py] = center(position);
  const [sx, sy] = center(maze.start);
  const [ex, ey] = center(maze.exit);
  return <svg ref={svgRef} className="maze" viewBox={`0 0 ${span} ${span}`} role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
    <title id={titleId}>{maze.name} maze</title>
    <desc id={descriptionId}>{size} by {size} maze. Current position: row {Math.floor(position / size) + 1}, column {position % size + 1}. Exit: row {Math.floor(maze.exit / size) + 1}, column {maze.exit % size + 1}. {maze.doors.map(door => `Door ${door.id}: ${Math.round(door.probability * 100)}% chance of opening, ${knowledge[door.id]}.`).join(' ')}</desc>
    <g className="maze-floor">{[...rooms].map(cell =>
      <rect key={cell} x={PAD + cell % size * CELL} y={PAD + Math.floor(cell / size) * CELL} width={CELL} height={CELL} />
    )}</g>
    {visited.map(cell => { const [x, y] = center(cell); return <rect key={cell} className="visited-cell" x={x - CELL / 2 + 2} y={y - CELL / 2 + 2} width={CELL - 4} height={CELL - 4} rx="3" />; })}
    {path.length > 1 && <polyline className="planned-path" points={path.map(cell => center(cell).join(',')).join(' ')} />}
    <text className="room-label" x={sx} y={sy + 4} textAnchor="middle">S</text>
    <rect className="exit-marker" x={ex - 12} y={ey - 12} width="24" height="24" rx="3" />
    <text className="exit-label" x={ex} y={ey + 4} textAnchor="middle">E</text>
    <g className="maze-walls">{walls}</g>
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
