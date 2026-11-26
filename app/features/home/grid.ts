/** Pure Home grid engine: free placement, no overlaps (overlapped tiles are pushed down). */

/** Phones get 4 columns; wider screens (tablets) get more, so cells stay a comfortable size. */
export const MIN_COLS = 4;
export const MAX_COLS = 8;
export const MAX_H = 4;
export const GRID_GAP = 12;
/** Target cell width used to pick the column count. */
const TARGET_CELL = 96;

export type Rect = { x: number; y: number; w: number; h: number };
export type GridItem = Rect & { id: string };
type Size = { w: number; h: number };

export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, Math.round(v)));

/** Keep a rect inside `cols` columns and the size limits. */
export function clampRect(r: Rect, min: Size, cols = MIN_COLS): Rect {
  const w = clamp(r.w, min.w, cols);
  const h = clamp(r.h, min.h, MAX_H);
  return { x: clamp(r.x, 0, cols - w), y: Math.max(0, Math.round(r.y)), w, h };
}

/** Resolve overlaps top-down: `fixed` never move; each other item is pushed below whatever it hits. */
export function settle<T extends GridItem>(
  items: readonly T[],
  fixed: readonly T[] = [],
): T[] {
  const done: T[] = [...fixed];
  const rest = [...items]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((t) => ({ ...t }));
  for (const t of rest) {
    let hit: T | undefined;
    while ((hit = done.find((s) => overlaps(s, t)))) t.y = hit.y + hit.h;
    done.push(t);
  }
  return done;
}

/** Keep input order, take rects from `next`. */
const byIdOrder = <T extends GridItem>(layout: readonly T[], next: T[]) => {
  const byId = new Map(next.map((t) => [t.id, t]));
  return layout.map((t) => byId.get(t.id)!);
};

/** Put `id` exactly at `rect` (gaps allowed); anything it overlaps is pushed down. */
export function place<T extends GridItem>(
  layout: readonly T[],
  id: string,
  rect: Rect,
): T[] {
  const moved = layout.find((t) => t.id === id);
  if (!moved) return [...layout];
  return byIdOrder(
    layout,
    settle(
      layout.filter((t) => t.id !== id),
      [{ ...moved, ...rect }],
    ),
  );
}

/** Fit a stored layout to the current column count (e.g. a tablet layout on a phone). */
export function fit<T extends GridItem>(
  layout: readonly T[],
  cols: number,
  min: (id: T['id']) => Size,
): T[] {
  return byIdOrder(
    layout,
    settle(layout.map((t) => ({ ...t, ...clampRect(t, min(t.id), cols) }))),
  );
}

/** First top-most, start-most spot where a w×h tile fits. */
export function firstFreeSpot(
  layout: readonly Rect[],
  w: number,
  h: number,
  cols = MIN_COLS,
): { x: number; y: number } {
  for (let y = 0; ; y++) {
    for (let x = 0; x <= cols - w; x++) {
      if (!layout.some((r) => overlaps(r, { x, y, w, h }))) return { x, y };
    }
  }
}

/** Number of rows the layout occupies. */
export const rows = (layout: readonly Rect[]) =>
  layout.reduce((m, r) => Math.max(m, r.y + r.h), 0);

/** Column count and pixel geometry for a measured grid width. */
export function gridMetrics(width: number) {
  const cols = Math.max(
    MIN_COLS,
    Math.min(
      MAX_COLS,
      Math.floor((width + GRID_GAP) / (TARGET_CELL + GRID_GAP)),
    ),
  );
  const cell = Math.max(0, (width - GRID_GAP * (cols - 1)) / cols);
  return { cols, cell, step: cell + GRID_GAP };
}

/**
 * Absolute style for a rect. Uses logical `start`, so the platform mirrors it:
 * column 0 is on the right in RTL and on the left in LTR. Never flip by hand
 * (RN already swaps left/right in RTL, so a manual flip mirrors twice).
 */
export function rectStyle(r: Rect, step: number) {
  return {
    position: 'absolute' as const,
    start: r.x * step,
    top: r.y * step,
    width: r.w * step - GRID_GAP,
    height: r.h * step - GRID_GAP,
  };
}
