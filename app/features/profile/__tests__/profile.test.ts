import path from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { describe, expect, it } from "vitest";
import { personalize } from "@roi/shared";

import { SETTINGS_KEYS } from "../../../constants/app";
import type { Clock } from "../../db/events";
import * as schema from "../../db/schema";
import {
  DEFAULT_HOME_TILES,
  IMPLEMENTED_HOME_TOOLS,
  LAST_VISIBLE_TOOL_ERROR,
  moveHomeTile,
  readHomeTiles,
  readOrCreateVerseSeed,
  readUserProfile,
  saveHomeTiles,
  saveUserProfile,
  toggleHomeTileVisibility,
  type HomeToolId,
} from "../repository";
import { UI_COPY, uiCopy, type UiCopyKey } from "../ui-copy";

const MIGRATIONS_FOLDER = path.resolve(__dirname, "../../../drizzle");

function createDeterministicClock(startMs = 1_763_769_600_000): Clock {
  let currentMs = startMs;
  let counter = 1;
  return {
    now: () => {
      const value = currentMs;
      currentMs += 1_000;
      return value;
    },
    rand: (n: number) => {
      const bytes = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        bytes[i] = (counter + i) & 0xff;
      }
      counter += 1;
      return bytes;
    },
  };
}

function openMigratedMemoryDb() {
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { sqlite, db };
}

describe("profile repository & gender-aware personalization", () => {
  it("returns default profile when unset, persists updates to SQLite settings, and recovers from corrupted JSON", () => {
    const { sqlite, db } = openMigratedMemoryDb();
    try {
      const clock = createDeterministicClock();

      expect(readUserProfile(db)).toEqual({ name: "", gender: "male" });

      const saved = saveUserProfile(db, clock, {
        name: "  مريم  ",
        gender: "female",
      });
      expect(saved).toEqual({ name: "مريم", gender: "female" });
      expect(readUserProfile(db)).toEqual({ name: "مريم", gender: "female" });

      const row = db
        .select()
        .from(schema.settings)
        .where(eq(schema.settings.id, SETTINGS_KEYS.USER_PROFILE))
        .get();
      expect(row).toBeDefined();
      expect(JSON.parse(row!.value)).toEqual({
        name: "مريم",
        gender: "female",
      });

      // Corrupt row falls back safely to canonical defaults (T-04-03)
      db.update(schema.settings)
        .set({ value: "{broken-json" })
        .where(eq(schema.settings.id, SETTINGS_KEYS.USER_PROFILE))
        .run();
      expect(readUserProfile(db)).toEqual({ name: "", gender: "male" });
    } finally {
      sqlite.close();
    }
  });

  it("returns all canonical home tiles, guards hiding the last visible implemented tool, and persists toggles and reorders", () => {
    const { sqlite, db } = openMigratedMemoryDb();
    try {
      const clock = createDeterministicClock();

      expect(readHomeTiles(db)).toEqual(DEFAULT_HOME_TILES);
      expect(readHomeTiles(db).map((t) => [t.id, t.visible, t.order])).toEqual([
        ["dailyVerse", true, 0],
        ["weeklyVerse", true, 1],
        ["leyaana", true, 2],
        ["memorize", true, 3],
        ["intercession", true, 4],
        ["gratitude", true, 5],
        ["dailyBlessing", true, 6],
        ["dailyName", true, 7],
        ["prayToday", true, 8],
        ["readingPlan", true, 9],
      ]);

      // Phase 5 enables leyaana, intercession, and gratitude; turning off the last visible tool is blocked
      expect(Array.from(IMPLEMENTED_HOME_TOOLS)).toEqual([
        "dailyVerse",
        "weeklyVerse",
        "leyaana",
        "memorize",
        "intercession",
        "gratitude",
        "dailyBlessing",
        "dailyName",
        "prayToday",
        "readingPlan",
      ]);
      const singleImplemented = new Set<HomeToolId>(["leyaana"]);
      const blocked = toggleHomeTileVisibility(
        db,
        clock,
        "leyaana",
        singleImplemented,
      );
      expect(blocked).toEqual({
        ok: false,
        reason: "last_visible",
        message: LAST_VISIBLE_TOOL_ERROR,
        tiles: DEFAULT_HOME_TILES,
      });

      // With multiple implemented tools, turning one off persists while turning off the last is blocked
      const twoImplemented = new Set<HomeToolId>(["leyaana", "memorize"]);
      const toggledOff = toggleHomeTileVisibility(
        db,
        clock,
        "memorize",
        twoImplemented,
      );
      expect(toggledOff.ok).toBe(true);
      expect(readHomeTiles(db).find((t) => t.id === "memorize")?.visible).toBe(
        false,
      );

      const blockedSecond = toggleHomeTileVisibility(
        db,
        clock,
        "leyaana",
        twoImplemented,
      );
      expect(blockedSecond.ok).toBe(false);
      if (!blockedSecond.ok) {
        expect(blockedSecond.reason).toBe("last_visible");
      }

      // Reordering persists deterministically to SQLite settings
      const movedUp = moveHomeTile(db, clock, "gratitude", "up");
      expect(movedUp.map((t) => t.id)).toEqual([
        "dailyVerse",
        "weeklyVerse",
        "leyaana",
        "memorize",
        "gratitude",
        "intercession",
        "dailyBlessing",
        "dailyName",
        "prayToday",
        "readingPlan",
      ]);
      expect(readHomeTiles(db).map((t) => [t.id, t.order])).toEqual([
        ["dailyVerse", 0],
        ["weeklyVerse", 1],
        ["leyaana", 2],
        ["memorize", 3],
        ["gratitude", 4],
        ["intercession", 5],
        ["dailyBlessing", 6],
        ["dailyName", 7],
        ["prayToday", 8],
        ["readingPlan", 9],
      ]);

      // Explicit saveHomeTiles persists and creates/reuses verse seed
      const resaved = saveHomeTiles(db, clock, movedUp);
      expect(resaved).toEqual(movedUp);

      const seed1 = readOrCreateVerseSeed(db, clock);
      const seed2 = readOrCreateVerseSeed(db, clock);
      expect(seed1.length).toBeGreaterThan(10);
      expect(seed2).toBe(seed1);
    } finally {
      sqlite.close();
    }
  });

  it("adds tools from a newer build hidden, under the saved layout, without moving it", () => {
    const { sqlite, db } = openMigratedMemoryDb();
    try {
      const ids = [
        "dailyVerse",
        "weeklyVerse",
        "leyaana",
        "memorize",
        "intercession",
        "gratitude",
      ] as const;
      // A custom layout of six full-width tiles, stacked.
      const old = ids.map((id, i) => ({
        id,
        visible: true,
        order: i,
        size: "M",
        x: 0,
        y: i * 2,
        w: 4,
        h: 2,
      }));
      db.insert(schema.settings)
        .values({
          id: SETTINGS_KEYS.HOME_TILES,
          value: JSON.stringify(old),
          createdAt: 1,
          updatedAt: 1,
          deletedAt: null,
        })
        .run();
      const read = readHomeTiles(db);
      for (const o of old) {
        const t = read.find((r) => r.id === o.id)!;
        expect([t.x, t.y, t.w, t.h]).toEqual([o.x, o.y, o.w, o.h]);
      }
      // Stacked below the old layout (rows 0..11), none overlapping: 4x2, 4x2, 4x3.
      const rect = (id: string) => {
        const t = read.find((r) => r.id === id)!;
        // Hidden: the user adds it from the Home editor if they want it.
        expect(t.visible).toBe(false);
        return [t.x, t.y, t.w, t.h];
      };
      expect(rect("dailyBlessing")).toEqual([0, 12, 4, 2]);
      expect(rect("dailyName")).toEqual([0, 14, 4, 2]);
      expect(rect("prayToday")).toEqual([0, 16, 4, 3]);
      expect(rect("readingPlan")).toEqual([0, 19, 4, 2]);
    } finally {
      sqlite.close();
    }
  });

  it("resolves distinct Egyptian Arabic gender phrasing across Onboarding, Home, Leyaana, and Settings and neutral personalize fallback", () => {
    const genderDifferentiatedKeys: UiCopyKey[] = [
      "onboarding2Heading",
      "onboarding2Subtext",
      "onboarding2NamePlaceholder",
      "onboarding2MissingError",
      "onboarding3HeadingPrefix",
      "onboarding3GoogleDialogBody",
      "onboardingGoogleError",
      "homeGreetingPrefix",
      "homeIntroHeading",
      "homeIntroBody",
      "homeIntroDismiss",
      "leyaanaLongPressHint",
      "leyaanaCopyQuestion",
      "leyaanaEmptyFavoritesBody",
      "leyaanaEmptyHistoryBody",
      "leyaanaEmptySearchBody",
      "leyaanaEmptyPersonalBody",
      "leyaanaPersonalFormEmptyError",
      "leyaanaDeleteConfirmBody",
      "leyaanaSuggestOfflineError",
      "leyaanaSuggestSubmitError",
      "settingsEditPrompt",
      "settingsGoogleConnectHint",
      "settingsRateCta",
    ];

    for (const key of genderDifferentiatedKeys) {
      expect(UI_COPY[key]).toBeDefined();
      const maleText = uiCopy(key, "male");
      const femaleText = uiCopy(key, "female");
      expect(maleText.length).toBeGreaterThan(0);
      expect(femaleText.length).toBeGreaterThan(0);
      expect(femaleText).not.toBe(maleText);
    }

    const verse = {
      text: "لا تخف يا {الاسم} لأني معك",
      textFemale: "لا تخافي يا {الاسم} لأني معاكي",
    };
    expect(personalize(verse, { name: "يوسف", gender: "male" })).toBe(
      "لا تخف يا يوسف لأني معك",
    );
    expect(personalize(verse, { name: "مريم", gender: "female" })).toBe(
      "لا تخافي يا مريم لأني معاكي",
    );
    expect(personalize(verse, { name: "", gender: "male" })).toBe(
      "لا تخف يا لأني معك",
    );
    expect(
      personalize(
        { text: "الرب راعي {الاسم} فلا يعوزه شيء", textFemale: null },
        { name: "   ", gender: "female" },
      ),
    ).toBe("الرب راعي فلا يعوزه شيء");
  });
});

describe("profile empty-name guard", () => {
  it("refuses to save a blank / invisible-only name", () => {
    const { sqlite, db } = openMigratedMemoryDb();
    try {
      const clock = createDeterministicClock();
      for (const name of ["", "   ", "\u200B\u200F", "ً"]) {
        expect(() => saveUserProfile(db, clock, { name, gender: "male" })).toThrow();
      }
      expect(readUserProfile(db)).toEqual({ name: "", gender: "male" });
    } finally {
      sqlite.close();
    }
  });
});
