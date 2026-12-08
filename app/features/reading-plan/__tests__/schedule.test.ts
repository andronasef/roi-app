import { describe, expect, it } from 'vitest';

import { BOOKS, OT } from '../books';
import {
  ALL_BOOKS,
  NT_BOOKS,
  OT_BOOKS,
  addDays,
  cachedSchedule,
  chapterCount,
  dayIndex,
  groupChapters,
  isRun,
  schedule,
  scopeOf,
} from '../schedule';

const verses = (b: number, c: number) => BOOKS[b]!.v[c - 1]!;

// Ported from small-tools-plus tests/bible.test.js, plus the helpers the app adds.
describe('book data', () => {
  it('canon totals match Van Dyck / KJV', () => {
    expect(BOOKS.length).toBe(66);
    expect(BOOKS.reduce((s, b) => s + b.v.length, 0)).toBe(1189);
    expect(BOOKS.reduce((s, b) => s + b.v.reduce((a, x) => a + x, 0), 0)).toBe(31102);
    expect(BOOKS.slice(0, OT).reduce((s, b) => s + b.v.length, 0)).toBe(929);
    expect(BOOKS[18]!.v.length).toBe(150);
  });

  it('has an Arabic and an English name for every book', () => {
    for (const b of BOOKS) {
      expect(b.names.ar).toMatch(/[؀-ۿ]/);
      expect(b.en).toMatch(/^[A-Za-z0-9 ]+$/);
    }
    expect(BOOKS[0]!.en).toBe('Genesis');
    expect(BOOKS[65]!.en).toBe('Revelation');
  });
});

describe('schedule', () => {
  it('fewer chapters than days: no split, order kept', () => {
    const s = schedule([31], 7); // يونان
    expect(s.length).toBe(7);
    expect(s.flat().map((x) => x.c)).toEqual([1, 2, 3, 4]);
  });

  it('whole Bible in 30 days: each chapter once, days balanced', () => {
    const s = schedule(ALL_BOOKS, 30);
    const flat = s.flat();
    expect(flat.length).toBe(1189);
    expect(new Set(flat.map((x) => `${x.b}:${x.c}`)).size).toBe(1189);
    const w = s.map((d) => d.reduce((a, x) => a + verses(x.b, x.c), 0));
    expect(Math.max(...w) / Math.min(...w)).toBeLessThan(1.6);
  });

  it('keeps canon order whatever order the books were picked in, and ignores duplicates', () => {
    const s = schedule([42, 0, 42], 3).flat();
    expect(s[0]).toEqual({ b: 0, c: 1 });
    expect(s.at(-1)).toEqual({ b: 42, c: 21 });
    expect(s.length).toBe(50 + 21);
  });

  it('clamps days to at least one and caches by books + days', () => {
    expect(schedule([31], 0)).toHaveLength(1);
    expect(cachedSchedule([31], 7)).toBe(cachedSchedule([31], 7));
  });
});

describe('dates', () => {
  it('dayIndex ignores DST', () => {
    expect(dayIndex('2026-03-28', '2026-03-30')).toBe(2);
    expect(dayIndex('2026-12-05', '2026-12-05')).toBe(0);
    expect(dayIndex('2026-12-05', '2026-12-01')).toBe(-4);
  });

  it('addDays crosses months, years and DST', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-01-01', 364)).toBe('2026-12-31');
  });
});

describe('helpers', () => {
  it('counts chapters and names the scope', () => {
    expect(chapterCount(ALL_BOOKS)).toBe(1189);
    expect(chapterCount(OT_BOOKS)).toBe(929);
    expect(chapterCount(NT_BOOKS)).toBe(260);
    expect(scopeOf(ALL_BOOKS)).toBe('all');
    expect(scopeOf(OT_BOOKS)).toBe('ot');
    expect(scopeOf(NT_BOOKS)).toBe('nt');
    expect(scopeOf([31])).toBe('custom');
  });

  it('groups consecutive chapters by book', () => {
    expect(
      groupChapters([
        { b: 0, c: 49 },
        { b: 0, c: 50 },
        { b: 1, c: 1 },
      ]),
    ).toEqual([
      { b: 0, cs: [49, 50] },
      { b: 1, cs: [1] },
    ]);
    expect(isRun([3, 4, 5])).toBe(true);
    expect(isRun([3, 5])).toBe(false);
  });
});
