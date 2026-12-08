import { BOOKS, OT } from './books';

/** One chapter of a plan: `b` = book index (0..65), `c` = chapter number (1-based). */
export interface ChapterRef {
  b: number;
  c: number;
}

/** Every book index in canon order, and the two testaments. */
export const ALL_BOOKS: readonly number[] = BOOKS.map((_, i) => i);
export const OT_BOOKS: readonly number[] = ALL_BOOKS.slice(0, OT);
export const NT_BOOKS: readonly number[] = ALL_BOOKS.slice(OT);

/** Read marks are keyed by chapter (`b:c`), never by day, so editing a plan keeps them. */
export const chapterKey = (x: ChapterRef): string => `${x.b}:${x.c}`;

/**
 * Chapters of the given books (in canon order) spread over `days`, weighted by
 * verses, never splitting a chapter. A chapter lands on the day its midpoint
 * falls in: `floor((before + verses / 2) / total * days)`. Days can be empty when
 * there are fewer chapters than days (Jonah in 7 days).
 */
export function schedule(books: readonly number[], days: number): ChapterRef[][] {
  const n = Math.max(1, Math.floor(days));
  const out: ChapterRef[][] = Array.from({ length: n }, () => []);
  const chapters = [...new Set(books)]
    .filter((b) => b >= 0 && b < BOOKS.length)
    .sort((a, b) => a - b)
    .flatMap((b) => BOOKS[b]!.v.map((v, i) => ({ b, c: i + 1, v })));
  const total = chapters.reduce((s, x) => s + x.v, 0);
  let before = 0;
  for (const x of chapters) {
    out[Math.min(n - 1, Math.floor(((before + x.v / 2) / total) * n))]!.push({
      b: x.b,
      c: x.c,
    });
    before += x.v;
  }
  return out;
}

const cache = new Map<string, ChapterRef[][]>();

/** `schedule` memoized by books + days (recomputed only when those change). */
export function cachedSchedule(books: readonly number[], days: number): ChapterRef[][] {
  const key = `${[...books].sort((a, b) => a - b).join(',')}|${days}`;
  let hit = cache.get(key);
  if (!hit) {
    if (cache.size > 32) cache.clear();
    hit = schedule(books, days);
    cache.set(key, hit);
  }
  return hit;
}

const DAY_MS = 86_400_000;

/** Whole days from `start` to `today`, both local 'YYYY-MM-DD' keys. UTC, so DST never shifts it. */
export function dayIndex(start: string, today: string): number {
  return Math.round((Date.parse(today) - Date.parse(start)) / DAY_MS);
}

/** 'YYYY-MM-DD' + k days (calendar arithmetic in UTC, DST-safe). */
export function addDays(key: string, k: number): string {
  return new Date(Date.parse(key) + k * DAY_MS).toISOString().slice(0, 10);
}

/** Local `Date` (midnight) for a 'YYYY-MM-DD' key, for display. */
export function keyToLocalDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

/** Total chapters in the given books. */
export function chapterCount(books: readonly number[]): number {
  return [...new Set(books)].reduce((s, b) => s + (BOOKS[b]?.v.length ?? 0), 0);
}

/** Consecutive chapters of the same book, grouped (a day's reading, or the missed list). */
export interface ChapterGroup {
  b: number;
  cs: number[];
}

export function groupChapters(list: readonly ChapterRef[]): ChapterGroup[] {
  const out: ChapterGroup[] = [];
  for (const x of list) {
    const g = out.at(-1);
    if (g && g.b === x.b) g.cs.push(x.c);
    else out.push({ b: x.b, cs: [x.c] });
  }
  return out;
}

/** True when the group's chapters are one unbroken run (3, 4, 5). */
export function isRun(cs: readonly number[]): boolean {
  return cs.length > 0 && cs.at(-1)! - cs[0]! + 1 === cs.length;
}

const sameSet = (a: readonly number[], b: readonly number[]) => {
  const x = [...new Set(a)].sort((p, q) => p - q);
  return x.length === b.length && x.every((v, i) => v === b[i]);
};

export type PlanScope = 'all' | 'ot' | 'nt' | 'custom';

/** Which preset (if any) a book selection matches. */
export function scopeOf(books: readonly number[]): PlanScope {
  if (sameSet(books, ALL_BOOKS)) return 'all';
  if (sameSet(books, OT_BOOKS)) return 'ot';
  if (sameSet(books, NT_BOOKS)) return 'nt';
  return 'custom';
}
