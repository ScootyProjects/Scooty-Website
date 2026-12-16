import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { glideToY } from '../../hooks/usePageGlide';
import { contentsPlace } from './contentsPlace';

/**
 * The page's contents as a slim rail on the right edge: a tick for each part, a marker that rides the
 * rail in step with the scroll, and the name of the part in view beside it while the page moves.
 * Pointing at the rail, tapping it or tabbing into it opens the full list, and an entry glides the
 * page to its part. It is there at every width: slimmer on a small screen, where a tap opens it.
 *
 * Entries are found, not listed, so a new section shows up without being registered anywhere: every
 * part the page glide stops at (a <section> or [data-glide-stop]), plus anything marked data-toc, such
 * as an article's headings. An entry is named by its data-toc, or failing that by its first heading.
 * The look is in index.css (.page-toc).
 */

const ENTRIES = 'main section, main [data-glide-stop], main [data-toc]';
const NESTED = 'section, [data-glide-stop], [data-toc]';
const MIN_ENTRIES = 3; // fewer isn't worth a list
const MIN_PART_SHARE = 0.25; // as in pageGlide.ts: a strip thinner than this share of the view is a band, not a part
const NAME_LINGERS_MS = 1400; // how long the part's name stays up once the page stops moving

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
  const [open, setOpen] = useState(false);
  const rail = useRef<HTMLElement>(null);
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

  // Where the reader is. The marker moves every frame, so it is set straight on the element; only a
  // change of part re-renders.
  useEffect(() => {
    const nav = rail.current;
    if (!nav) return;
    let frame = 0;
    let rest = 0;
    const place = () => {
      frame = 0;
      const { active, position } = contentsPlace(
        entries.map(topOf),
        window.scrollY,
        window.innerHeight,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      nav.style.setProperty('--toc-at', position.toFixed(3));
      setActive(active);
    };
    const placeSoon = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    const onScroll = () => {
      placeSoon();
      nav.setAttribute('data-moving', '');
      window.clearTimeout(rest);
      rest = window.setTimeout(() => nav.removeAttribute('data-moving'), NAME_LINGERS_MS);
    };
    place();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', placeSoon);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', placeSoon);
      cancelAnimationFrame(frame);
      window.clearTimeout(rest);
    };
  }, [entries]);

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

  return (
    <nav
      ref={rail}
      className="page-toc"
      aria-label="On this page"
      data-open={open ? '' : undefined}
      // The rows shrink to fit a short window, which takes knowing how many there are.
      style={{ '--toc-n': entries.length } as CSSProperties}
      onPointerEnter={onPointer}
      onPointerLeave={onPointer}
      onPointerDown={onPointer}
      onClick={onClick}
    >
      <div className="page-toc-rail">
        <ol>
          {entries.map((entry, i) => (
            <li key={i}>
              <button type="button" className="page-toc-entry" data-entry={i} aria-current={i === current ? 'location' : undefined}>
                {/* Two wrappers: the outer one opens from nothing to the name's width, the inner one holds the padding. */}
                <span className="page-toc-name"><span><span>{entry.label}</span></span></span>
                <span className="page-toc-tick" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
        <div className="page-toc-marker" aria-hidden>
          {/* Keyed, so a new name fades in rather than swapping under the reader's eye. */}
          <span key={current} className="page-toc-now">{entries[current].label}</span>
        </div>
      </div>
    </nav>
  );
};
