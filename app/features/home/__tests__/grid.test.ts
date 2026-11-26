import { describe, expect, it } from "vitest";

import {
  clampRect,
  firstFreeSpot,
  fit,
  gridMetrics,
  overlaps,
  place,
  type GridItem,
} from "../grid";

const noOverlap = (l: GridItem[]) =>
  l.every((a, i) => l.every((b, j) => i === j || !overlaps(a, b)));
const at = (l: GridItem[], id: string) => l.find((t) => t.id === id)!;
const one = () => ({ w: 1, h: 1 });

describe("home grid", () => {
  const base: GridItem[] = [
    { id: "a", x: 0, y: 0, w: 2, h: 2 },
    { id: "b", x: 2, y: 0, w: 2, h: 1 },
    { id: "c", x: 0, y: 2, w: 4, h: 1 },
  ];

  it("drops a tile exactly where asked and keeps gaps", () => {
    const out = place(base, "b", { x: 3, y: 5, w: 1, h: 1 });
    expect(at(out, "b")).toMatchObject({ x: 3, y: 5 });
    expect(at(out, "c").y).toBe(2); // nothing moves up into the gap
    expect(noOverlap(out)).toBe(true);
  });

  it("pushes overlapped tiles down, cascading", () => {
    const out = place(base, "b", { x: 0, y: 0, w: 4, h: 1 });
    expect(at(out, "a").y).toBe(1);
    expect(at(out, "c").y).toBe(3);
    expect(noOverlap(out)).toBe(true);
  });

  it("never overlaps after random moves", () => {
    let l = base;
    for (let i = 0; i < 200; i++) {
      const t = l[i % l.length]!;
      const w = 1 + (i % 4);
      l = place(l, t.id, { x: (i * 7) % (5 - w), y: (i * 3) % 6, w, h: 1 + (i % 3) });
      expect(noOverlap(l)).toBe(true);
    }
  });

  it("clamps rects and finds free spots", () => {
    expect(clampRect({ x: 3, y: -1, w: 3, h: 9 }, { w: 2, h: 2 })).toEqual({
      x: 1,
      y: 0,
      w: 3,
      h: 4,
    });
    expect(firstFreeSpot(base, 2, 1)).toEqual({ x: 2, y: 1 });
    expect(firstFreeSpot(base, 1, 1, 8)).toEqual({ x: 4, y: 0 });
  });

  it("picks more columns on wide screens and fits wide layouts back", () => {
    expect(gridMetrics(340).cols).toBe(4);
    expect(gridMetrics(760).cols).toBeGreaterThan(4);
    const wide: GridItem[] = [
      { id: "a", x: 0, y: 0, w: 4, h: 1 },
      { id: "b", x: 6, y: 0, w: 2, h: 1 },
    ];
    const out = fit(wide, 4, one);
    expect(out.every((t) => t.x + t.w <= 4)).toBe(true);
    expect(noOverlap(out)).toBe(true);
  });
});
