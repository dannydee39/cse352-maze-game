import type { Door, DoorStatus } from '../core/types';

/** Native SVG diameter; the board controls its smaller on-screen size. */
export const DOOR_MARKER_SIZE = 38;

/** Public probability and this controller's knowledge are deliberately separate. */
export default function DoorMarker({ door, status, x, y, vertical, scale }: {
  door: Door; status: DoorStatus; x: number; y: number; vertical: boolean; scale: number;
}) {
  const percent = Math.round(door.probability * 100);
  const label = `Door ${door.id}: ${percent}% chance of opening, ${status}`;
  return <g className={`door door-${status}`} role="img" aria-label={label}>
    <title>{label}</title>
    <line className="door-edge" x1={x - (vertical ? 0 : 22)} y1={y - (vertical ? 22 : 0)}
      x2={x + (vertical ? 0 : 22)} y2={y + (vertical ? 22 : 0)} />
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="door-marker">
      <circle className="door-marker-face" r="19" />
      <circle className="door-probability-track" r="17.5" />
      {door.probability > 0 && <circle className="door-probability-arc" r="17.5" pathLength="100"
        strokeDasharray={`${door.probability * 100} 100`} transform="rotate(-90)" />}
      <text className="door-marker-id" textAnchor="middle" y="-4">{door.id}</text>
      <text className="door-marker-probability" textAnchor="middle" y="9"
        textLength={percent === 100 ? 26 : undefined} lengthAdjust="spacingAndGlyphs">{percent}%</text>
      <circle className="door-state-face" cx="15" cy="-15" r="7.5" />
      <text className="door-state-symbol" x="15" y="-11" textAnchor="middle">
        {status === 'unknown' ? '?' : status === 'open' ? '✓' : '×'}
      </text>
    </g>
  </g>;
}
