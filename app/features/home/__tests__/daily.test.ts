import { describe, expect, it } from "vitest";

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
      { blessing: row() },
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
      { blessing: row() },
      { name: "مريم", gender: "female" },
      "2026-12-05",
    );
    expect(peeks.dailyBlessing?.lines).toEqual(["مريم، ربنا معاكي"]);
  });

  it("shows the empty line when there is no blessing", () => {
    const peeks = buildHomePeeks(
      { blessing: null },
      { name: "", gender: "male" },
      "2026-12-05",
    );
    expect(peeks.dailyBlessing).toEqual({ lines: ["لسه مفيش محتوى النهارده"] });
  });
});
