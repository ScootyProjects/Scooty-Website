/*
 * The map under the Plan. Connect. Go. story: the RideGuide prototype's sample morning in Toronto, drawn
 * the way its maps are (warm paper land, grey lake, Line 1 in yellow). Places are real stations at their
 * approximate positions; the times are the prototype's sample times (minutes after midnight).
 */

export type Pt = [x: number, y: number];

// A flat projection good enough for a city: map units, about 37 m each, north up.
const LON0 = -79.61;
const LAT0 = 43.815;
const KX = 2147;
const KY = 2970;
const P = (lat: number, lon: number): Pt => [(lon - LON0) * KX, (LAT0 - lat) * KY];
const path = (points: [number, number][]) => points.map(([lat, lon]) => P(lat, lon));

export const toD = (points: Pt[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** Line 1 southbound from Finch: the prototype's 8:02 train. */
export const LINE1_SOUTH: { name: string; at: Pt; time: number }[] = (
  [
    ['Finch', 43.7806, -79.4148, 482],
    ['North York Centre', 43.7684, -79.4128, 484],
    ['Sheppard–Yonge', 43.7615, -79.4111, 486],
    ['York Mills', 43.744, -79.4066, 489],
    ['Lawrence', 43.7251, -79.4022, 492],
    ['Eglinton', 43.7059, -79.3984, 495],
    ['Davisville', 43.6977, -79.3972, 497],
    ['St Clair', 43.688, -79.3934, 499],
    ['Summerhill', 43.6822, -79.3911, 501],
    ['Rosedale', 43.6769, -79.3888, 502],
    ['Bloor–Yonge', 43.6709, -79.3857, 504],
    ['Wellesley', 43.6655, -79.3838, 505],
    ['College', 43.6613, -79.383, 507],
    ['TMU', 43.6563, -79.3807, 508],
    ['Queen', 43.6524, -79.3793, 509],
    ['King', 43.649, -79.3778, 511],
    ['Union', 43.6453, -79.3806, 512],
  ] as const
).map(([name, lat, lon, time]) => ({ name, at: P(lat, lon), time }));

const stop = (name: string) => LINE1_SOUTH.find((s) => s.name === name)!.at;
export const FINCH = stop('Finch');
export const UNION = stop('Union');
export const EGLINTON = stop('Eglinton');
export const BLOOR_YONGE = stop('Bloor–Yonge');
/** Home, Yonge St at Finch Ave: a two-minute walk from the platform (drawn a little longer, to be seen). */
export const HOME = P(43.776, -79.399);
export const OLD_CUMMER = P(43.7928, -79.3712);

/** Where the train is at a given minute between Finch (8:02) and Union (8:32), and the last stop it reached. */
export const rideAt = (t: number): { at: Pt; index: number } => {
  let i = 0;
  while (i < LINE1_SOUTH.length - 2 && t >= LINE1_SOUTH[i + 1].time) i += 1;
  const a = LINE1_SOUTH[i];
  const b = LINE1_SOUTH[i + 1];
  const f = Math.min(1, Math.max(0, (t - a.time) / (b.time - a.time)));
  return { at: [a.at[0] + (b.at[0] - a.at[0]) * f, a.at[1] + (b.at[1] - a.at[1]) * f], index: f >= 1 ? i + 1 : i };
};

/** Line 1's other arm, from Union up University and Spadina to Vaughan. */
export const LINE1_WEST = path([
  [43.6453, -79.3806], [43.6476, -79.3848], [43.6508, -79.3868], [43.6548, -79.3884], [43.66, -79.3904], [43.6672, -79.3934],
  [43.6683, -79.3997], [43.6672, -79.4037], [43.6748, -79.407], [43.6841, -79.4153], [43.6993, -79.4359], [43.7088, -79.4407],
  [43.7158, -79.444], [43.7247, -79.4475], [43.7348, -79.4502], [43.7495, -79.4621], [43.7536, -79.4785], [43.765, -79.491],
  [43.774, -79.4999], [43.7769, -79.5103], [43.7832, -79.5233], [43.7942, -79.5273],
]);

export const LINE2 = path([
  [43.6372, -79.5361], [43.6453, -79.5244], [43.6481, -79.5113], [43.6501, -79.495], [43.65, -79.4842], [43.6516, -79.4759],
  [43.654, -79.4665], [43.6556, -79.4596], [43.6567, -79.4527], [43.6593, -79.4428], [43.6602, -79.4357], [43.6624, -79.4264],
  [43.6641, -79.4183], [43.666, -79.4111], [43.6672, -79.4037], [43.6683, -79.3997], [43.6702, -79.39], [43.6709, -79.3857],
  [43.6722, -79.3765], [43.6738, -79.3689], [43.6767, -79.3584], [43.6783, -79.3523], [43.6799, -79.3449], [43.681, -79.3374],
  [43.6826, -79.3302], [43.6842, -79.323], [43.6863, -79.3127], [43.689, -79.3017], [43.6945, -79.2889], [43.7114, -79.2795],
  [43.7323, -79.2637],
]);

/** The Richmond Hill GO line, from Union up the Don Valley past Old Cummer. */
export const GO_RH = path([
  [43.6453, -79.3806], [43.6466, -79.37], [43.653, -79.356], [43.666, -79.359], [43.68, -79.363], [43.696, -79.36],
  [43.712, -79.352], [43.732, -79.346], [43.75, -79.353], [43.7663, -79.3634], [43.7928, -79.3712], [43.83, -79.385],
]);

/** Viva Blue, north up Yonge from Finch. */
export const VIVA_BLUE = path([[43.7806, -79.4148], [43.7975, -79.4206], [43.84, -79.426]]);

/** Lake Ontario, and the Toronto Islands in it. */
export const LAKE = path([
  [43.585, -79.7], [43.59, -79.54], [43.606, -79.5], [43.624, -79.475], [43.632, -79.45], [43.634, -79.42], [43.637, -79.4],
  [43.641, -79.38], [43.643, -79.36], [43.642, -79.345], [43.655, -79.33], [43.665, -79.3], [43.675, -79.27], [43.695, -79.24],
  [43.72, -79.2], [43.74, -79.16], [43.76, -79.1], [43.4, -79.1], [43.4, -79.7],
]);
export const ISLANDS = path([[43.6285, -79.398], [43.6225, -79.372], [43.6205, -79.35], [43.6255, -79.343], [43.6305, -79.36], [43.6315, -79.386]]);

/** The arterial grid: a road every 2 km, turned to the city's own grid. */
export const ARTERIALS: [Pt, Pt][] = (() => {
  const spacing = 53.5;
  const ns: Pt = [0.208, 0.978];
  const ew: Pt = [0.961, -0.276];
  const roads: [Pt, Pt][] = [];
  const line = ([x, y]: Pt, [dx, dy]: Pt): [Pt, Pt] => [[x - dx * 900, y - dy * 900], [x + dx * 900, y + dy * 900]];
  for (let k = -9; k <= 9; k += 1) roads.push(line([FINCH[0] + k * spacing, FINCH[1]], ns));
  for (let j = -3; j <= 10; j += 1) roads.push(line([FINCH[0], FINCH[1] + j * spacing], ew));
  return roads;
})();
