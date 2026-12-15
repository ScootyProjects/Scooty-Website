import { project, type MobilityScene, type Point } from './scene';

/**
 * Clears a route drawn over the map: removes every building, tree, lamp and piece of street furniture
 * (and any fair, whose wheel stands tall) whose on-screen shape reaches the route, hides the blimp, and
 * gives the scene a `blocked` test so live extras such as signal posts stay clear too. The route then
 * reads as painted on the streets rather than floating over the city.
 *
 * Everything is in projected map units, the space the route overlay draws in.
 */
const MARGIN = 10; // the route's widest stroke (the white casing, 14) halved, plus breathing room

export function clearAlongRoute(scene: MobilityScene, route: readonly Point[]) {
  // Sample the projected route densely enough that no shape can slip between two samples.
  const samples: Point[] = [];
  for (let i = 1; i < route.length; i++) {
    const a = project(route[i - 1]), b = project(route[i]);
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3));
    for (let k = 0; k <= n; k++) samples.push({ x: a.x + (b.x - a.x) * (k / n), y: a.y + (b.y - a.y) * (k / n) });
  }
  const blocked = (left: number, top: number, right: number, bottom: number) =>
    samples.some((s) => s.x > left - MARGIN && s.x < right + MARGIN && s.y > top - MARGIN && s.y < bottom + MARGIN);

  scene.scenery = scene.scenery.filter((o) => {
    if (o.kind === 'tree') {
      const crown = project({ x: o.x, y: o.y }, o.height);
      return !blocked(crown.x - 12, crown.y - 13, crown.x + 12, project({ x: o.x, y: o.y }).y);
    }
    // Pitched roofs and chimneys rise up to ~20 above a building's walls.
    const rise = o.kind === 'building' ? 22 : o.kind === 'lamp' ? 4 : 6;
    const left = project({ x: o.x, y: o.y + o.depth }).x - 3;
    const right = project({ x: o.x + o.width, y: o.y }).x + 3;
    const top = project({ x: o.x, y: o.y }, o.height + rise).y;
    const bottom = project({ x: o.x + o.width, y: o.y + o.depth }).y + 2;
    return !blocked(left, top, right, bottom);
  });
  scene.facilities = scene.facilities.filter((f) => {
    if (f.kind !== 'fair') return true;
    const base = { x: f.x + f.width / 2, y: f.y + f.depth / 2 };
    const hub = project(base, 47);
    return !blocked(hub.x - 38, hub.y - 38, hub.x + 38, project(base).y + 8);
  });
  scene.blocked = blocked;
  scene.hideBlimp = true;
}
