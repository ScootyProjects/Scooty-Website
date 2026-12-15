import { useEffect, useRef } from 'react';
import { advanceTraffic, thinRiders } from './traffic';
import { clearAlongRoute } from './clearance';
import { NIGHT_GROUND, drawNightFlow, drawNightMap, prepareNightSprites } from './night';
import { createMobilityScene, drawMobilityFlow, drawMobilityMap, prepareMobilitySprites, setSceneLogo, MAP_HEIGHT, MAP_WIDTH, type MapView } from './scene';

const PLAYBACK_RATE = 3.2;

/** How map units (the space `project` in scene.ts returns) land on the host: screen = offset + map × scale. */
export type MapLayout = { scale: number; offsetX: number; offsetY: number; width: number; height: number };

type Props = {
  /**
   * A map point (in projected map units) to keep in view instead of centring the map, e.g. where an
   * overlay draws. On phones it sits at `compactY` of the height, with the map zoomed by `compactZoom`.
   */
  focus?: { x: number; y: number; compactZoom?: number; compactY?: number };
  /** Called whenever the map is laid out again, so an overlay can draw in the same map units. */
  onLayout?: (layout: MapLayout) => void;
  /**
   * A route (world points) drawn over the map: everything standing on or over it is removed, so the
   * route lies directly on the streets. Read once, when the scene is built.
   */
  clearRoute?: readonly { x: number; y: number }[];
  /** Keep 1 in this many bikes and 1 in this many scooters (e.g. 10 removes 90%). Read once. */
  riderEvery?: number;
  /** `night` draws the same city after dark (see night.ts); the hero uses the daytime one. */
  variant?: 'day' | 'night';
};

const clampRange = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Decorative, locally rendered illustration. No map tiles, location access, or network requests. */
export function MobilityNetwork({ focus, onLayout, clearRoute, riderEvery, variant = 'day' }: Props = {}) {
  const clearRouteRef = useRef(clearRoute);
  const riderEveryRef = useRef(riderEvery);
  const night = variant === 'night';
  // Read through refs so the canvas effect runs once, whatever the parent passes on each render.
  const focusRef = useRef(focus);
  focusRef.current = focus;
  const onLayoutRef = useRef(onLayout);
  onLayoutRef.current = onLayout;
  const hostRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const base = baseRef.current;
    if (!host || !canvas || !base) return;
    // Two stacked layers: the static ground is painted once into the lower canvas, and each frame only
    // clears and redraws the transparent upper one (the compositor combines them for free).
    const context = canvas.getContext('2d');
    const baseContext = base.getContext('2d', { alpha: false });
    if (!context || !baseContext) return;
    const ctx = context;
    const background = baseContext;
    const surface = canvas;
    const ground = base;
    const container = host;
    const scene = createMobilityScene();
    if (riderEveryRef.current && riderEveryRef.current > 1) thinRiders(scene.traffic, riderEveryRef.current);
    if (clearRouteRef.current) clearAlongRoute(scene, clearRouteRef.current);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let visible = false;
    let disposed = false;
    let width = 0;
    let height = 0;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let dpr = 1;
    let compact = false;
    let lastFrame = 0;
    let time = 0;
    let view: MapView | undefined;
    // Frame pacing: up to ~60 fps, dropping to a steady ~30 fps (rather than stuttering) on devices that
    // can't draw a frame in time, and returning to 60 once they can.
    const FAST = 1000 / 60, SLOW = 1000 / 30;
    let frameInterval = FAST;
    let drawCost = 0;

    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, surface.width, surface.height);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
      if (night) drawNightFlow(ctx, scene, reducedMotion.matches ? 0 : time, compact, view);
      else drawMobilityFlow(ctx, scene, reducedMotion.matches ? 0 : time, compact, view);
    }

    function tick(now: number) {
      frame = 0;
      if (disposed || !visible || document.hidden || reducedMotion.matches) return;
      // A few ms of tolerance absorbs requestAnimationFrame timestamp jitter, so a 60 Hz display draws
      // every frame and a 120 Hz one exactly every other frame, instead of skipping at random.
      if (now - lastFrame >= frameInterval - 3) {
        const elapsed = Math.min((now - lastFrame) / 1000, .1) * PLAYBACK_RATE;
        time += elapsed;
        const started = performance.now();
        advanceTraffic(scene.traffic, elapsed);
        lastFrame = now;
        draw();
        drawCost = drawCost * .9 + (performance.now() - started) * .1;
        if (frameInterval === FAST && drawCost > 12) frameInterval = SLOW;
        else if (frameInterval === SLOW && drawCost < 7) frameInterval = FAST;
      }
      frame = requestAnimationFrame(tick);
    }

    function syncAnimation() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (disposed || !width || !height) return;
      if (reducedMotion.matches) draw();
      if (visible && !document.hidden && !reducedMotion.matches) {
        lastFrame = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    function resize() {
      if (disposed) return;
      const rect = container.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const nextCompact = window.innerWidth < 768;
      // Bound both resolution and total backing-store area on large/retina displays.
      const nextDpr = Math.min(window.devicePixelRatio || 1, nextCompact ? 1.5 : 2, Math.sqrt(1_800_000 / (rect.width * rect.height)));
      if (width === rect.width && height === rect.height && dpr === nextDpr && compact === nextCompact) return;
      width = rect.width;
      height = rect.height;
      compact = nextCompact;
      dpr = nextDpr;
      surface.width = ground.width = Math.round(width * dpr);
      surface.height = ground.height = Math.round(height * dpr);
      // Cover the full hero while keeping the city and river in view.
      const target = focusRef.current;
      scale = Math.max(width / MAP_WIDTH, height / MAP_HEIGHT) * 1.08 * (compact && target?.compactZoom ? target.compactZoom : 1);
      offsetX = (width - MAP_WIDTH * scale) / 2;
      offsetY = (height - MAP_HEIGHT * scale) / 2;
      if (target) {
        // Bring the focus towards the middle (or `compactY` on phones) without uncovering the edge of the map.
        const atY = compact && target.compactY !== undefined ? target.compactY : .5;
        offsetX = clampRange(width / 2 - target.x * scale, width - MAP_WIDTH * scale, 0);
        offsetY = clampRange(height * atY - target.y * scale, height - MAP_HEIGHT * scale, 0);
      }
      onLayoutRef.current?.({ scale, offsetX, offsetY, width, height });
      // Visible part of the map, so drawing skips everything the crop hides (most of it on a phone).
      view = { left: -offsetX / scale, top: -offsetY / scale, right: (width - offsetX) / scale, bottom: (height - offsetY) / scale };
      render();
      syncAnimation();
    }

    function render() {
      background.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
      if (night) {
        drawNightMap(background, scene);
        prepareNightSprites(scene, dpr * scale);
      } else {
        drawMobilityMap(background, scene);
        prepareMobilitySprites(scene, dpr * scale);
      }
      draw();
    }

    // GO signage and the SCOOTY blimp use the real logos; re-cache sprites as each one loads. The SCOOTY
    // logo is painted small, so its 480px WebP export is plenty.
    const logoImages = ([['go', '/assets/Cities/go-transit-logo.svg'], ['scooty', '/assets/optimized/assets-partners-transparent-scooty-horizontal-logo-480.webp']] as const).map(([kind, src]) => {
      const image = new Image();
      image.onload = () => {
        if (disposed) return;
        setSceneLogo(kind, image);
        if (width && height) render();
      };
      image.src = src;
      return image;
    });

    const resizeObserver = new ResizeObserver(resize);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncAnimation();
    }, { threshold: 0 });
    resize();
    resizeObserver.observe(container);
    intersectionObserver.observe(container);
    document.addEventListener('visibilitychange', syncAnimation);
    reducedMotion.addEventListener('change', syncAnimation);
    window.addEventListener('resize', resize, { passive: true });

    return () => {
      disposed = true;
      logoImages.forEach(image => { image.onload = null; });
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', syncAnimation);
      reducedMotion.removeEventListener('change', syncAnimation);
      window.removeEventListener('resize', resize);
      // Release cached backing-store memory on route changes.
      base.width = base.height = 0;
      scene.sprites.forEach(sprite => { sprite.image.width = sprite.image.height = 0; });
      scene.sprites.clear();
    };
  }, [night]);

  return (
    <div ref={hostRef} className="editorial-hero-media mobility-network" aria-hidden="true" style={night ? { backgroundColor: NIGHT_GROUND, backgroundImage: 'none' } : undefined}>
      <canvas ref={baseRef} className="mobility-network-canvas" />
      <canvas ref={canvasRef} className="mobility-network-canvas" />
    </div>
  );
}
