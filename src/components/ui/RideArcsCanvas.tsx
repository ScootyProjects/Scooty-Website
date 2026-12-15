import { useEffect, useRef } from 'react';

/**
 * The Riders backdrop, on white: a tilted street grid, a dashed city boundary, and trips drawn as glowing
 * orange / magenta arcs between hot spots, which are joined by a mesh of connections. It opens with a
 * firework over each hot spot, and the map fills in as they fade. Drawn at the device pixel ratio, so it
 * stays sharp at any size. The trips are illustrative, generated in the browser, not ride data.
 */

const ORANGE = [255, 150, 20] as const;
const MAGENTA = [214, 52, 235] as const;
const GRID = 'rgba(15, 23, 42, 0.07)';
const ROAD = 'rgba(15, 23, 42, 0.13)';
const BOUNDARY = '#2FA4E7';

type Pt = { u: number; v: number };
type Trip = { a: Pt; b: Pt; rgb: readonly number[]; born: number; dur: number; lift: number; width: number };

// Hot spots on the ground plane (0..1): where trips cluster, like the source map's dense fans.
const HUBS: (Pt & { w: number; spread: number })[] = [
  { u: 0.17, v: 0.28, w: 3, spread: 0.091 },
  { u: 0.34, v: 0.62, w: 2, spread: 0.078 },
  { u: 0.52, v: 0.3, w: 3, spread: 0.104 },
  { u: 0.6, v: 0.55, w: 3, spread: 0.091 },
  { u: 0.6, v: 0.86, w: 1.5, spread: 0.052 },
  { u: 0.86, v: 0.42, w: 2.5, spread: 0.091 },
  { u: 0.28, v: 0.88, w: 1.2, spread: 0.065 },
  { u: 0.75, v: 0.18, w: 1.2, spread: 0.078 },
];
const HUB_TOTAL = HUBS.reduce((s, h) => s + h.w, 0);

// The connections between hot spots: each to its nearest few, plus every long crossing to the busiest.
const MESH: [number, number][] = (() => {
  const edges = new Map<string, [number, number]>();
  const add = (i: number, j: number) => {
    if (i !== j) edges.set(i < j ? `${i}-${j}` : `${j}-${i}`, i < j ? [i, j] : [j, i]);
  };
  HUBS.forEach((h, i) => {
    HUBS.map((o, j) => ({ j, d: Math.hypot(o.u - h.u, o.v - h.v) }))
      .sort((a, b) => a.d - b.d)
      .slice(1, 5)
      .forEach(({ j }) => add(i, j));
    HUBS.forEach((o, j) => { if (o.w >= 3) add(i, j); });
  });
  return [...edges.values()];
})();
const STRANDS = 4; // arcs per connection, fanned out so a connection reads as a bundle of trips

// The opening, in ms from when the map scrolls into view: fireworks, then the map, then its history of trips.
const FLIGHT = 420; // a rocket's climb to its hot spot
const BURST = 1500;
const LAUNCH_GAP = 150;
const MAP_IN = [900, 2300] as const;
const TRIPS_IN = [1300, 3300] as const;
const INTRO_END = FLIGHT + LAUNCH_GAP * (HUBS.length - 1) * 1.2 + BURST + 400;
const SPARKS = 64;

/** 0 before `a`, 1 after `b`, eased between. */
const ramp = (t: number, [a, b]: readonly [number, number]) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Repeatable noise, so a spark keeps its course from frame to frame. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

const BOUNDARY_PTS: Pt[] = [
  { u: 0.04, v: 0.16 }, { u: 0.36, v: 0.1 }, { u: 0.37, v: 0.04 }, { u: 0.41, v: 0.04 }, { u: 0.41, v: 0.09 },
  { u: 0.97, v: 0.02 }, { u: 0.99, v: 0.5 }, { u: 0.93, v: 0.9 }, { u: 0.95, v: 0.99 },
  { u: 0.62, v: 0.95 }, { u: 0.4, v: 1.0 }, { u: 0.02, v: 0.72 },
];

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

const pickHubPoint = (): Pt => {
  let r = Math.random() * HUB_TOTAL;
  const hub = HUBS.find((h) => (r -= h.w) <= 0) ?? HUBS[0];
  return { u: hub.u + gauss() * hub.spread, v: hub.v + gauss() * hub.spread };
};

const randomPoint = (): Pt => ({ u: 0.05 + Math.random() * 0.9, v: 0.05 + Math.random() * 0.9 });

export const RideArcsCanvas = ({ className = '' }: { className?: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Two layers: the static map, and a slowly fading "history" of finished trips that builds density.
    const mapLayer = document.createElement('canvas');
    const history = document.createElement('canvas');
    const mapCtx = mapLayer.getContext('2d')!;
    const histCtx = history.getContext('2d')!;

    let W = 0, H = 0, dpr = 1;
    let trips: Trip[] = [];
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let spawnDebt = 0;
    let fadeClock = 0;
    let startedAt: number | null = null; // when the opening began: the first time the map is properly in view
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Ground plane -> screen: a gentle perspective tilt, nearer rows wider, like the source's 3D map.
    const project = (p: Pt) => {
      const depth = 0.72 + 0.28 * p.v; // far edge narrower
      // On wide screens the map sits to the right, clear of the section's copy.
      const wide = W >= 1024;
      const x = W * (wide ? 0.66 : 0.5) + (p.u - 0.5) * W * (wide ? 0.86 : 1) * depth;
      const y = H * 0.12 + p.v * H * 0.82;
      return { x, y };
    };

    const tripPoint = (t: Trip, k: number) => {
      const a = project(t.a), b = project(t.b);
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const x = a.x + (b.x - a.x) * k;
      const y = a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * dist * t.lift;
      return { x, y };
    };

    const drawMap = () => {
      mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mapCtx.clearRect(0, 0, W, H);
      mapCtx.lineCap = 'round';
      // Street grid.
      mapCtx.strokeStyle = GRID;
      mapCtx.lineWidth = 1;
      for (let i = -16; i <= 30; i++) {
        const u = i / 24;
        const a = project({ u, v: -0.1 }), b = project({ u, v: 1.15 });
        mapCtx.beginPath(); mapCtx.moveTo(a.x, a.y); mapCtx.lineTo(b.x, b.y); mapCtx.stroke();
      }
      for (let i = -1; i <= 16; i++) {
        const v = i / 14;
        const a = project({ u: -0.7, v }), b = project({ u: 1.3, v });
        mapCtx.beginPath(); mapCtx.moveTo(a.x, a.y); mapCtx.lineTo(b.x, b.y); mapCtx.stroke();
      }
      // A couple of highways.
      mapCtx.strokeStyle = ROAD;
      mapCtx.lineWidth = 2.2;
      const highway = (pts: Pt[]) => {
        mapCtx.beginPath();
        pts.forEach((p, i) => { const s = project(p); if (i === 0) mapCtx.moveTo(s.x, s.y); else mapCtx.lineTo(s.x, s.y); });
        mapCtx.stroke();
      };
      const curve = (f: (t: number) => Pt) => highway(Array.from({ length: 60 }, (_, i) => f(i / 59)));
      curve((t) => ({ u: -0.6 + t * 1.8, v: 0.98 - 0.25 * Math.sin(t * 2.4) }));
      curve((t) => ({ u: 0.46 + 0.08 * Math.sin(t * 3), v: -0.1 + t * 1.2 }));
      curve((t) => ({ u: 0.02 + 0.06 * Math.sin(t * 4.2), v: -0.05 + t * 1.15 }));
      // City boundary, dashed.
      mapCtx.strokeStyle = BOUNDARY;
      mapCtx.lineWidth = 1.6;
      mapCtx.setLineDash([5, 4]);
      mapCtx.beginPath();
      BOUNDARY_PTS.forEach((p, i) => { const s = project(p); if (i === 0) mapCtx.moveTo(s.x, s.y); else mapCtx.lineTo(s.x, s.y); });
      mapCtx.closePath();
      mapCtx.stroke();
      mapCtx.setLineDash([]);
    };

    const spawn = (now: number) => {
      const fromHub = Math.random() < 0.9;
      const a = fromHub ? pickHubPoint() : randomPoint();
      // Mostly short hops fanning out of a hot spot; now and then a cross-town trip between hubs.
      const local = Math.random() < 0.82;
      const b = local
        ? { u: a.u + gauss() * 0.16, v: a.v + gauss() * 0.13 }
        : pickHubPoint();
      trips.push({
        a, b,
        rgb: Math.random() < 0.55 ? ORANGE : MAGENTA,
        born: now,
        dur: 1100 + Math.random() * 1900,
        lift: local ? 0.3 + Math.random() * 0.35 : 0.14 + Math.random() * 0.14,
        width: 0.55 + Math.random() * 0.7,
      });
    };

    const strokeTrip = (c: CanvasRenderingContext2D, t: Trip, k0: number, k1: number, alpha: number, width: number) => {
      const steps = Math.max(4, Math.ceil((k1 - k0) * 28));
      c.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = tripPoint(t, k0 + ((k1 - k0) * i) / steps);
        if (i === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
      }
      c.strokeStyle = `rgba(${t.rgb[0]},${t.rgb[1]},${t.rgb[2]},${alpha})`;
      c.lineWidth = width;
      c.stroke();
    };

    /** A point along one strand of a connection, `k` from 0 to 1. */
    const meshPoint = (edge: number, strand: number, k: number) => {
      const [i, j] = MESH[edge];
      const a = project(HUBS[i]), b = project(HUBS[j]);
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const lift = 0.1 + strand * 0.055;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * dist * lift };
    };

    const traceMesh = (edge: number, strand: number, k0: number, k1: number) => {
      for (let i = 0; i <= 20; i++) {
        const p = meshPoint(edge, strand, k0 + ((k1 - k0) * i) / 20);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
    };

    const drawMesh = (now: number, shown: number) => {
      if (shown <= 0) return;
      ctx.lineWidth = 0.9;
      [ORANGE, MAGENTA].forEach((rgb, c) => {
        ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.34)`;
        ctx.beginPath();
        MESH.forEach((_, e) => {
          for (let strand = 0; strand < STRANDS; strand++) if ((e + strand) % 2 === c) traceMesh(e, strand, 0, shown);
        });
        ctx.stroke();
      });
      // A pulse runs along each connection, alternating direction.
      ctx.lineWidth = 2.4;
      MESH.forEach((_, e) => {
        const rgb = e % 2 ? MAGENTA : ORANGE;
        const t = (now / (2600 + (e % 5) * 420) + noise(e)) % 1;
        const head = Math.min(shown, t);
        ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.9)`;
        const from = Math.max(0, head - 0.07);
        ctx.beginPath();
        if (e % 3) traceMesh(e, e % STRANDS, from, head);
        else traceMesh(e, e % STRANDS, 1 - head, 1 - from);
        ctx.stroke();
      });
    };

    /** A rocket climbs to each hot spot and bursts; sparks slow as they spread, then droop and fade. */
    const drawFireworks = (t: number) => {
      const reach = Math.min(W, H) * 0.2;
      HUBS.forEach((hub, h) => {
        const launch = ((h * 5) % HUBS.length) * LAUNCH_GAP; // out of order, so they go off around the map
        const at = project(hub);
        const rgb = h % 2 ? MAGENTA : ORANGE;
        const climb = (t - launch) / FLIGHT;
        if (climb > 0 && climb < 1) {
          const k = 1 - (1 - climb) ** 2;
          const y = H * 1.02 + (at.y - H * 1.02) * k;
          const tail = Math.min(H * 0.14, H * 1.02 - y);
          const trail = ctx.createLinearGradient(0, y, 0, y + tail);
          trail.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.95)`);
          trail.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
          ctx.strokeStyle = trail;
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(at.x, y); ctx.lineTo(at.x, y + tail); ctx.stroke();
        }
        const life = (t - launch - FLIGHT) / BURST;
        if (life <= 0 || life >= 1) return;
        const size = reach * (0.7 + hub.w * 0.16);
        for (let i = 0; i < SPARKS; i++) {
          const seed = h * 100 + i;
          const angle = (i / SPARKS) * Math.PI * 2 + noise(seed) * 0.2;
          const speed = 0.45 + noise(seed + 0.5) * 0.55;
          const tint = noise(seed + 0.25) < 0.5 ? ORANGE : MAGENTA;
          const point = (k: number) => {
            const spread = (1 - Math.exp(-3.2 * k)) * size * speed;
            return { x: at.x + Math.cos(angle) * spread, y: at.y + Math.sin(angle) * spread * 0.86 + k * k * size * 0.34 };
          };
          ctx.strokeStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${(0.95 * (1 - life) ** 0.8).toFixed(3)})`;
          ctx.lineWidth = 0.9 + (1 - life) * 1.5;
          ctx.beginPath();
          for (let q = 0; q <= 5; q++) {
            const p = point(Math.max(0, life - 0.2 + (0.2 * q) / 5));
            if (q === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }
        if (life < 0.35) {
          ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.5 * (1 - life / 0.35)).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(at.x, at.y, (life / 0.35) * size * 0.55, 0, Math.PI * 2); ctx.stroke();
        }
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      W = rect.width; H = rect.height;
      // Sharp on a retina laptop, bounded on anything larger.
      dpr = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(4_000_000 / Math.max(1, W * H))));
      for (const c of [canvas, mapLayer, history]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      histCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      histCtx.lineCap = 'round';
      drawMap();
      // Resizing wipes the layers, so rebuild a settled history: the first frame is never empty.
      const inFlight = trips;
      trips = [];
      for (let i = 0; i < (W < 768 ? 2400 : 4200); i++) spawn(0);
      trips.forEach((t) => strokeTrip(histCtx, t, 0, 1, 0.24, t.width * 0.7));
      trips = inFlight;
    };

    const frame = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const t = reduce ? Infinity : startedAt === null ? 0 : now - startedAt;
      const mapIn = reduce ? 1 : ramp(t, MAP_IN);
      const tripsIn = reduce ? 1 : ramp(t, TRIPS_IN);

      // Keep roughly 450 trips in flight once the opening has handed over.
      spawnDebt += dt * 0.22 * tripsIn;
      while (spawnDebt >= 1 && trips.length < 700) { spawn(now); spawnDebt -= 1; }

      // Let the history fade a touch so the map breathes instead of saturating.
      if (tripsIn === 1) fadeClock += dt;
      if (fadeClock > 160) {
        fadeClock = 0;
        histCtx.save();
        histCtx.setTransform(1, 0, 0, 1, 0, 0);
        histCtx.globalCompositeOperation = 'destination-out';
        histCtx.fillStyle = 'rgba(0,0,0,0.02)';
        histCtx.fillRect(0, 0, history.width, history.height);
        histCtx.restore();
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = mapIn;
      if (mapIn > 0) ctx.drawImage(mapLayer, 0, 0);
      ctx.globalAlpha = tripsIn;
      if (tripsIn > 0) ctx.drawImage(history, 0, 0);
      ctx.globalAlpha = 1;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'multiply';
      drawMesh(now, tripsIn);
      // Trips in flight share one path per colour and weight: far fewer strokes than one each.
      const alive: Trip[] = [];
      const halo = [new Path2D(), new Path2D()];
      const core = [new Path2D(), new Path2D()];
      const heads = [new Path2D(), new Path2D()];
      for (const trip of trips) {
        const k = (now - trip.born) / trip.dur;
        if (k >= 1) {
          // Finished: leave a faint trace behind in the history layer.
          strokeTrip(histCtx, trip, 0, 1, 0.32, trip.width * 0.7);
          continue;
        }
        alive.push(trip);
        const head = easeInOut(k);
        const tail = Math.max(0, head - 0.45);
        const c = trip.rgb === ORANGE ? 0 : 1;
        const steps = Math.max(4, Math.ceil((head - tail) * 22));
        for (let i = 0; i <= steps; i++) {
          const p = tripPoint(trip, tail + ((head - tail) * i) / steps);
          if (i === 0) { halo[c].moveTo(p.x, p.y); core[c].moveTo(p.x, p.y); }
          else { halo[c].lineTo(p.x, p.y); core[c].lineTo(p.x, p.y); }
        }
        const from = tripPoint(trip, Math.max(0, head - 0.06)), to = tripPoint(trip, head);
        heads[c].moveTo(from.x, from.y);
        heads[c].lineTo(to.x, to.y);
      }
      // Soft halo, then the bright core, then a hot head.
      [ORANGE, MAGENTA].forEach((rgb, c) => {
        const layer = (path: Path2D, alpha: number, width: number) => {
          ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
          ctx.lineWidth = width;
          ctx.stroke(path);
        };
        layer(halo[c], 0.1, 2.9);
        layer(core[c], 0.6, 1.1);
        layer(heads[c], 0.95, 1.9);
      });
      if (t > 0 && t < INTRO_END) drawFireworks(t);
      ctx.globalCompositeOperation = 'source-over';
      trips = alive;

      if (visible && !reduce) raf = requestAnimationFrame(frame);
    };

    resize();
    if (reduce) frame(performance.now());
    else raf = requestAnimationFrame(frame);

    const ro = new ResizeObserver(() => {
      resize();
      if (reduce) frame(performance.now());
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was && !reduce) { last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!visible) cancelAnimationFrame(raf);
    }, { rootMargin: '200px 0px' });
    // The opening waits until enough of the map is on screen to be seen.
    const opening = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      startedAt = performance.now();
      opening.disconnect();
    }, { threshold: 0.35 });
    opening.observe(canvas);
    io.observe(canvas);

    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); opening.disconnect(); };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={`block ${className}`} />;
};

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
