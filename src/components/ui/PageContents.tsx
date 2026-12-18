import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import { Flag } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { glideToY } from '../../hooks/usePageGlide';
import { contentsPlace } from './contentsPlace';
import { trailPath, trailPoint, trailStops } from './contentsTrail';
import { ScooterRider } from './ScooterRider';

/**
 * The page's contents as a little board game on the right edge: a winding track of tiles with a
 * numbered space for each part of the page, and a rider on a scooter who travels the track in step
 * with the scroll, from one space to the next, leaving the tiles behind them yellow. The part in view
 * is named beside the rider while the page moves. Pointing at the board, tapping it or tabbing into
 * it opens the full list, and an entry glides the page to its part. It is there at every width:
 * slimmer on a small screen, where a tap opens it.
 *
 * Entries are found, not listed, so a new section shows up without being registered anywhere: every
 * part the page glide stops at (a <section> or [data-glide-stop]), plus anything marked data-toc, such
 * as an article's headings. An entry is named by its data-toc, or failing that by its first heading.
 * The look is in index.css (.page-toc); the track's geometry is in contentsTrail.ts.
 */

const ENTRIES = 'main section, main [data-glide-stop], main [data-toc]';
const NESTED = 'section, [data-glide-stop], [data-toc]';
const MIN_ENTRIES = 3; // fewer isn't worth a list
const MIN_PART_SHARE = 0.25; // as in pageGlide.ts: a strip thinner than this share of the view is a band, not a part
const NAME_LINGERS_MS = 1400; // how long the part's name stays up once the page stops moving
const RIDING_LINGERS_MS = 220; // and how long the rider still looks in motion

/** The board, in px: its width, the two lanes the spaces alternate between, and the tallest a row gets. */
const BOARD = {
  wide: { name: 'wide', width: 58, lanes: [17, 41], rowMax: 46, pad: 12 },
  // Narrower where the page's content reaches the edge of the window, so less of it sits under the board.
  mid: { name: 'mid', width: 46, lanes: [14, 32], rowMax: 42, pad: 10 },
  slim: { name: 'slim', width: 28, lanes: [9, 19], rowMax: 24, pad: 8 },
} as const;
const WIDE_FROM = 1440; // the page keeps a gutter this board fits in
const SLIM_BELOW = 1024; // no room to spare under this width
const TOUCH_ROW = 38; // room for a fingertip once the list is open
const MIN_ROW = 16;
const NUMBERED_ROW = 30; // a space shows its number only in a row at least this tall
const BOARD_MARGIN = 150; // window height kept clear of the board, so the rows shrink to fit a short window
const TURN_PX = 0.25; // sideways travel in a frame that counts as the rider changing direction

const readWindow = () => ({
  board: window.innerWidth < SLIM_BELOW ? BOARD.slim : window.innerWidth < WIDE_FROM ? BOARD.mid : BOARD.wide,
  coarse: window.matchMedia('(pointer: coarse)').matches,
  height: window.innerHeight,
});

type Entry = {
  el: HTMLElement;
  label: string;
  /** Room kept above the entry when the page is sent to it: its scroll-margin-top. */
  lead: number;
};

const isHeading = (el: Element) => /^H[1-6]$/.test(el.tagName);

const readEntries = (): Entry[] =>
  [...document.querySelectorAll<HTMLElement>(ENTRIES)]
    .filter((el) => !el.querySelector(NESTED) && (isHeading(el) || el.offsetHeight >= window.innerHeight * MIN_PART_SHARE))
    .map((el) => {
      const name = el.dataset.toc?.trim() || (isHeading(el) ? el : el.querySelector<HTMLElement>('h1, h2, h3'))?.innerText || '';
      return { el, label: name.replace(/\s+/g, ' ').trim(), lead: parseFloat(getComputedStyle(el).scrollMarginTop) || 0 };
    })
    .filter((entry) => entry.label);

const sameEntries = (a: Entry[], b: Entry[]) =>
  a.length === b.length && a.every((entry, i) => entry.el === b[i].el && entry.label === b[i].label && entry.lead === b[i].lead);

const topOf = ({ el, lead }: Entry) => el.getBoundingClientRect().top + window.scrollY - lead;

export const PageContents = () => {
  const { pathname } = useLocation();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState(0);
  const [reached, setReached] = useState(0);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(readWindow);
  const rail = useRef<HTMLElement>(null);
  const travelled = useRef<SVGPathElement>(null);
  // What the handlers go by: a tap's click follows its pointerdown too closely to wait for a render.
  const isOpen = useRef(false);
  const pointer = useRef('mouse');

  const show = (value: boolean) => {
    isOpen.current = value;
    setOpen(value);
  };

  // Which parts this page has. Before paint, so a new page never shows the last one's list. Read again
  // when the page changes size, which is also when a part arrives, leaves or stops being a thin band.
  useLayoutEffect(() => {
    let timer = 0;
    const read = () => setEntries((before) => {
      const now = readEntries();
      return sameEntries(before, now) ? before : now;
    });
    const readSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(read, 150);
    };
    read();
    isOpen.current = false;
    setOpen(false);
    const main = document.querySelector('main');
    const sizes = new ResizeObserver(readSoon);
    if (main) sizes.observe(main);
    window.addEventListener('resize', readSoon);
    return () => {
      window.clearTimeout(timer);
      sizes.disconnect();
      window.removeEventListener('resize', readSoon);
    };
  }, [pathname]);

  // The board is sized to the window: slimmer on a small screen, shorter rows in a short one.
  useEffect(() => {
    const onResize = () => setView((before) => {
      const now = readWindow();
      return now.board === before.board && now.coarse === before.coarse && now.height === before.height ? before : now;
    });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const { board } = view;
  const rowMax = open && view.coarse ? TOUCH_ROW : board.rowMax;
  const row = Math.max(MIN_ROW, Math.min(rowMax, Math.floor((view.height - BOARD_MARGIN) / Math.max(entries.length, 1))));
  const stops = useMemo(() => trailStops(entries.length, row, board.lanes[0], board.lanes[1]), [entries.length, row, board]);

  // Where the reader is. The rider moves every frame, so they are placed straight on the elements; only
  // a change of part, or a space reached or left, re-renders.
  useEffect(() => {
    const nav = rail.current;
    if (!nav) return;
    let frame = 0;
    let rest = 0;
    let pulledUp = 0;
    let lastX: number | null = null;
    const place = () => {
      frame = 0;
      const { active, position } = contentsPlace(
        entries.map(topOf),
        window.scrollY,
        window.innerHeight,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const at = trailPoint(stops, position);
      nav.style.setProperty('--toc-x', at.x.toFixed(2));
      nav.style.setProperty('--toc-y', at.y.toFixed(2));
      travelled.current?.setAttribute('d', trailPath(stops, position));
      // The rider faces the way they are travelling, whichever way the page is scrolled.
      if (lastX !== null && Math.abs(at.x - lastX) > TURN_PX) nav.setAttribute('data-facing', at.x > lastX ? 'right' : 'left');
      lastX = at.x;
      setActive(active);
      setReached(Math.floor(position + 0.02));
    };
    const placeSoon = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    const onScroll = () => {
      placeSoon();
      nav.setAttribute('data-moving', '');
      nav.setAttribute('data-riding', '');
      window.clearTimeout(rest);
      window.clearTimeout(pulledUp);
      rest = window.setTimeout(() => nav.removeAttribute('data-moving'), NAME_LINGERS_MS);
      pulledUp = window.setTimeout(() => nav.removeAttribute('data-riding'), RIDING_LINGERS_MS);
    };
    place();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', placeSoon);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', placeSoon);
      cancelAnimationFrame(frame);
      window.clearTimeout(rest);
      window.clearTimeout(pulledUp);
    };
  }, [entries, stops]);

  // Opened by a tap, the list has no pointer leaving it to close it: a touch anywhere else does.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && rail.current?.contains(event.target)) return;
      isOpen.current = false;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  if (entries.length < MIN_ENTRIES) return null;
  const current = Math.min(active, entries.length - 1);

  const onPointer = (event: PointerEvent) => {
    pointer.current = event.pointerType;
    if (event.pointerType !== 'mouse') return;
    if (event.type === 'pointerenter') show(true);
    if (event.type === 'pointerleave') show(false);
  };

  const onClick = (event: MouseEvent) => {
    // The closed rail is only ticks, so a tap on it opens the list rather than picking one blind.
    // A mouse has opened it by arriving, and a key press (detail 0) comes from an entry already in focus.
    if (!isOpen.current && event.detail > 0) {
      show(true);
      return;
    }
    const picked = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-entry]') : null;
    if (!picked) return;
    glideToY(topOf(entries[Number(picked.dataset.entry)]));
    if (pointer.current !== 'mouse') show(false);
  };

  const last = entries.length - 1;

  return (
    <nav
      ref={rail}
      className="page-toc"
      aria-label="On this page"
      data-open={open ? '' : undefined}
      data-board={board.name}
      style={{ '--toc-row': `${row}px`, '--toc-board': `${board.width}px`, '--toc-pad': `${board.pad}px` } as CSSProperties}
      onPointerEnter={onPointer}
      onPointerLeave={onPointer}
      onPointerDown={onPointer}
      onClick={onClick}
    >
      <div className="page-toc-rail">
        {/* The track: every tile, and over it the tiles already ridden. */}
        <svg className="page-toc-track" width={board.width} height={row * entries.length} aria-hidden>
          <path className="page-toc-tiles" d={trailPath(stops)} />
          <path ref={travelled} className="page-toc-tiles page-toc-ridden" d={trailPath(stops, 0)} />
        </svg>
        <ol>
          {entries.map((entry, i) => (
            <li key={i}>
              <button
                type="button"
                className="page-toc-entry"
                data-entry={i}
                data-reached={i <= reached ? '' : undefined}
                aria-current={i === current ? 'location' : undefined}
              >
                {/* Two wrappers: the outer one opens from nothing to the name's width, the inner one holds the padding. */}
                <span className="page-toc-name"><span><span>{entry.label}</span></span></span>
                <span className="page-toc-spot" aria-hidden>
                  <span className="page-toc-space" style={{ left: stops[i]?.x }}>
                    {board !== BOARD.slim && row >= NUMBERED_ROW && (i === last ? <Flag strokeWidth={2.6} /> : i + 1)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        <div className="page-toc-ride" aria-hidden>
          <div className="page-toc-rider">
            {/* Keyed, so the rider hops as they pull up at each new space. */}
            <span key={current} className="page-toc-hop">
              <ScooterRider />
            </span>
          </div>
          {/* Keyed, so a new name fades in rather than swapping under the reader's eye. */}
          <span key={current} className="page-toc-now">{entries[current].label}</span>
        </div>
      </div>
    </nav>
  );
};
