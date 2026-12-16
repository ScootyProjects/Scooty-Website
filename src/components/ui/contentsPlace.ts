/**
 * Where the reader is in a page's list of contents, worked out from the scroll position alone.
 * Kept free of the DOM and React, like pageGlide.ts, so it can be tested as plain arithmetic.
 */

export type ContentsPlace = {
  /** The entry to name as the one in view. */
  active: number;
  /** The top of the screen as a place along the list: 2.5 is half way from the third entry to the fourth. */
  position: number;
};

/** `tops` are the entries' scroll positions, in document order. */
export function contentsPlace(tops: number[], y: number, viewHeight: number, maxScroll: number): ContentsPlace {
  if (!tops.length) return { active: 0, position: 0 };
  const last = tops.length - 1;
  // The page can end before an entry's top reaches the top of the screen. It counts as reached there,
  // so the last entries of a page can still be arrived at.
  const reach = tops.map((top) => Math.min(top, maxScroll));

  let index = 0;
  for (let i = 1; i <= last; i++) if (reach[i] <= y + 0.5) index = i;

  const span = index < last ? reach[index + 1] - reach[index] : 0;
  if (span <= 0) return { active: index, position: index };
  const along = Math.min(Math.max((y - reach[index]) / span, 0), 1);
  // The name follows the marker, changing half way to the next entry. An entry taller than the screen
  // keeps its name for longer: until the next one has risen to the middle of the screen.
  const handover = Math.max(0.5, 1 - viewHeight / 2 / span);
  return { active: along >= handover ? index + 1 : index, position: index + along };
}
