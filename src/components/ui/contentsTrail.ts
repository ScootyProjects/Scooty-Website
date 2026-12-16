/**
 * The contents rail drawn as a board-game track: where each stop sits, the winding path that joins
 * them, and where a place along the list falls on that path. Plain arithmetic, like contentsPlace.ts,
 * so it can be tested without a browser.
 */

export type TrailPoint = { x: number; y: number };
type Leg = [TrailPoint, TrailPoint, TrailPoint, TrailPoint];

/** How far a leg runs straight down out of a stop before it turns, as a share of the row. */
const BEND = 0.62;

/** One stop per row, alternating between two lanes, so the track winds its way down the board. */
export const trailStops = (count: number, row: number, laneA: number, laneB: number): TrailPoint[] =>
  Array.from({ length: count }, (_, i) => ({ x: i % 2 ? laneB : laneA, y: (i + 0.5) * row }));

/** The S-bend from one stop to the next: it leaves heading down and arrives heading down. */
const leg = (a: TrailPoint, b: TrailPoint): Leg => {
  const reach = (b.y - a.y) * BEND;
  return [a, { x: a.x, y: a.y + reach }, { x: b.x, y: b.y - reach }, b];
};

const mix = (a: TrailPoint, b: TrailPoint, t: number): TrailPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** The first `t` of a leg, as a curve of its own. */
const legStart = ([p0, p1, p2, p3]: Leg, t: number): Leg => {
  const a = mix(p0, p1, t), b = mix(p1, p2, t), c = mix(p2, p3, t);
  const ab = mix(a, b, t), bc = mix(b, c, t);
  return [p0, a, ab, mix(ab, bc, t)];
};

const n = (value: number) => String(Math.round(value * 100) / 100);
const curveTo = ([, c1, c2, end]: Leg) => `C${n(c1.x)} ${n(c1.y)} ${n(c2.x)} ${n(c2.y)} ${n(end.x)} ${n(end.y)}`;

const clampPlace = (stops: TrailPoint[], position: number) => Math.min(Math.max(position, 0), Math.max(stops.length - 1, 0));

/**
 * The track as an SVG path, from the first stop as far as `position` (2.5 is half way from the third
 * stop to the fourth). Leave `position` out for the whole track.
 */
export function trailPath(stops: TrailPoint[], position = stops.length - 1): string {
  if (!stops.length) return '';
  const place = clampPlace(stops, position);
  const whole = Math.floor(place);
  let d = `M${n(stops[0].x)} ${n(stops[0].y)}`;
  for (let i = 0; i < whole; i++) d += curveTo(leg(stops[i], stops[i + 1]));
  const along = place - whole;
  if (along > 0 && whole < stops.length - 1) d += curveTo(legStart(leg(stops[whole], stops[whole + 1]), along));
  return d;
}

/** The point of the track at `position`: where the path from trailPath(stops, position) ends. */
export function trailPoint(stops: TrailPoint[], position: number): TrailPoint {
  if (!stops.length) return { x: 0, y: 0 };
  const place = clampPlace(stops, position);
  const whole = Math.floor(place);
  const along = place - whole;
  if (along <= 0 || whole >= stops.length - 1) return { ...stops[Math.min(whole, stops.length - 1)] };
  return legStart(leg(stops[whole], stops[whole + 1]), along)[3];
}
