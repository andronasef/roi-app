import { describe, expect, it } from "vitest";

import { localDateKey } from "@roi/shared";

import { dailyPrayerPicks } from "../../intercession/models";
import { buildHomePeeks } from "../daily";

const row = (over: Record<string, unknown> = {}) =>
  ({
    id: "b1",
    title: "بركة الصباح",
    text: "## عنوان\n\n**{الاسم}**، ربنا\nمعاك",
    textFemale: "**{الاسم}**، ربنا\nمعاكي",
    ...over,
  }) as never;

describe("buildHomePeeks", () => {
  it("shapes the blessing: title heading, stripped, flattened, personalised", () => {
    const peeks = buildHomePeeks(
      { blessing: row(), name: null, prayers: [] },
      { name: "مينا", gender: "male" },
      "2026-12-05",
    );
    expect(peeks.dailyBlessing).toEqual({
      heading: "بركة الصباح",
      lines: ["عنوان مينا، ربنا معاك"],
    });
  });

  it("uses the female text for a female profile", () => {
    const peeks = buildHomePeeks(
      { blessing: row(), name: null, prayers: [] },
      { name: "مريم", gender: "female" },
      "2026-12-05",
    );
    expect(peeks.dailyBlessing?.lines).toEqual(["مريم، ربنا معاكي"]);
  });

  it("shows the empty line when there is no blessing", () => {
    const peeks = buildHomePeeks(
      { blessing: null, name: null, prayers: [] },
      { name: "", gender: "male" },
      "2026-12-05",
    );
    expect(peeks.dailyBlessing).toEqual({ lines: ["لسه مفيش محتوى النهارده"] });
  });

  it("shapes the name of God like the blessing, and shows the empty line when null", () => {
    const profile = { name: "مينا", gender: "male" } as const;
    const withName = buildHomePeeks(
      { blessing: null, name: row({ title: "الراعي", text: "**{الاسم}** معاه" }), prayers: [] },
      profile,
      "2026-12-05",
    );
    expect(withName.dailyName).toEqual({ heading: "الراعي", lines: ["مينا معاه"] });
    const none = buildHomePeeks({ blessing: null, name: null, prayers: [] }, profile, "2026-12-05");
    expect(none.dailyName).toEqual({ lines: ["لسه مفيش محتوى النهارده"] });
  });
});

const TODAY = "2026-12-05";
const prayer = (i: number, over: Record<string, unknown> = {}) =>
  ({
    id: `p${i}`,
    body: `طلب ${i}`,
    personName: i % 2 ? `شخص ${i}` : null,
    createdAt: new Date(2026, 10, 1, 12, i).getTime(),
    pinnedAt: null,
    answeredAt: null,
    deletedAt: null,
    lastPrayedLocalDate: null,
    ...over,
  }) as never;

describe("prayToday peek", () => {
  const profile = { name: "", gender: "male" } as const;
  const build = (prayers: unknown[]) =>
    buildHomePeeks({ blessing: null, name: null, prayers: prayers as never }, profile, TODAY)
      .prayToday!;

  it("lists the same picks as the widget selector, formatted person: body", () => {
    const list = Array.from({ length: 7 }, (_, i) => prayer(i + 1));
    const picks = dailyPrayerPicks(list as never[], TODAY) as unknown as { id: string; body: string; personName: string | null }[];
    const peek = build(list);
    expect(peek.heading).toBeUndefined();
    expect(peek.lines).toHaveLength(5);
    expect(peek.lines).toEqual(
      picks.map((p) => (p.personName ? `${p.personName}: ${p.body}` : p.body)),
    );
  });

  it("moves prayed-today picks last with a check mark without changing the set", () => {
    const list = Array.from({ length: 3 }, (_, i) => prayer(i + 1));
    const [first] = dailyPrayerPicks(list as never[], TODAY) as unknown as { id: string }[];
    const marked = list.map((p) =>
      (p as unknown as { id: string }).id === first!.id
        ? { ...(p as object), lastPrayedLocalDate: TODAY }
        : p,
    );
    const lines = build(marked).lines;
    expect(lines).toHaveLength(3);
    expect(lines[2]).toMatch(/^✓ /);
    expect(lines.slice(0, 2).some((l) => l.startsWith("✓"))).toBe(false);
  });

  it("shows the empty line with no active prayers", () => {
    expect(build([prayer(1, { answeredAt: 5 })]).lines).toEqual(["لسه مفيش طلبات في تشفع"]);
    expect(localDateKey(new Date(2026, 11, 5))).toBe(TODAY);
  });
});
