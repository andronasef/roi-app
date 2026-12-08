import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { cleanText, uuidv7 } from '@roi/shared';

import { SETTINGS_KEYS } from '../../constants/app';
import { pick } from '../../lib/i18n/language';
import type { Clock, SyncDatabase } from '../db/events';
import { settings } from '../db/schema';
import { pushAllWidgets } from '../widgets/update';
import {
  clampRect,
  MAX_COLS,
  firstFreeSpot,
  rows,
  settle,
  type Rect,
} from '../home/grid';

export type Gender = 'male' | 'female';

export const userProfileSchema = z.object({
  name: z.string(),
  gender: z.enum(['male', 'female']),
});

export type UserProfile = z.infer<typeof userProfileSchema>;

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: '',
  gender: 'male',
};

export const HOME_TOOL_IDS = [
  'dailyVerse',
  'weeklyVerse',
  'leyaana',
  'memorize',
  'intercession',
  'gratitude',
  'dailyBlessing',
  'dailyName',
  'prayToday',
  'readingPlan',
] as const;

export type HomeToolId = (typeof HOME_TOOL_IDS)[number];

/** Every Home tool that renders (Phase 6 tools plus خطة القراية). */
export const IMPLEMENTED_HOME_TOOLS: ReadonlySet<HomeToolId> =
  new Set<HomeToolId>([
    'dailyVerse',
    'weeklyVerse',
    'leyaana',
    'memorize',
    'intercession',
    'gratitude',
    'dailyBlessing',
    'dailyName',
    'prayToday',
    'readingPlan',
  ]);

export const HOME_TILE_SIZES = ['S', 'M', 'L'] as const;
export type HomeTileSize = (typeof HOME_TILE_SIZES)[number];

export const DEFAULT_TILE_SIZE: Record<HomeToolId, HomeTileSize> = {
  dailyVerse: 'L',
  weeklyVerse: 'M',
  leyaana: 'M',
  memorize: 'M',
  intercession: 'M',
  gratitude: 'M',
  dailyBlessing: 'M',
  dailyName: 'M',
  prayToday: 'L',
  readingPlan: 'M',
};

export const LAST_VISIBLE_TOOL_ERROR = pick({
  ar: 'لازم تفضل أداة واحدة ظاهرة على الأقل في الشاشة الرئيسية',
  en: 'At least one tool has to stay visible on Home',
});

export const homeTileSchema = z.object({
  id: z.enum(HOME_TOOL_IDS),
  visible: z.boolean(),
  order: z.number().int().nonnegative(),
  size: z.enum(HOME_TILE_SIZES).default('M'),
  // 4-column grid placement (cells). Missing on configs saved before the grid editor.
  x: z.number().int().nonnegative().optional(),
  y: z.number().int().nonnegative().optional(),
  w: z.number().int().positive().optional(),
  h: z.number().int().positive().optional(),
});

export const homeTilesSchema = z.array(homeTileSchema).min(1);

export type HomeTileConfig = z.infer<typeof homeTileSchema>;

/** Tiles that show content (not just an icon card): min 2x2 and the taller default rects. */
const CONTENT_TOOLS: ReadonlySet<HomeToolId> = new Set([
  'dailyVerse',
  'weeklyVerse',
  'dailyBlessing',
  'dailyName',
  'prayToday',
  'readingPlan',
]);

/** Smallest grid size a tile may shrink to (content tiles keep room for a title + a line). */
export const minTileSize = (id: HomeToolId) =>
  CONTENT_TOOLS.has(id) ? { w: 2, h: 1 } : { w: 1, h: 1 };

/** Grid size matching the legacy S/M/L flow sizes, used to migrate old configs. */
function legacyRect(id: HomeToolId, size: HomeTileSize) {
  if (CONTENT_TOOLS.has(id)) {
    return { S: { w: 2, h: 2 }, M: { w: 4, h: 2 }, L: { w: 4, h: 3 } }[size];
  }
  return { S: { w: 2, h: 2 }, M: { w: 4, h: 1 }, L: { w: 4, h: 2 } }[size];
}

type GridTile = HomeTileConfig & Rect;

export const hasGrid = (t: HomeTileConfig): t is GridTile =>
  t.x !== undefined &&
  t.y !== undefined &&
  t.w !== undefined &&
  t.h !== undefined;

/**
 * Give every tile a valid grid rect: migrate legacy configs (pack in `order`),
 * clamp stored rects, and push overlapping visible tiles down.
 */
function withGrid(tiles: readonly HomeTileConfig[]): HomeTileConfig[] {
  const sorted = [...tiles].sort((a, b) => a.order - b.order);
  if (!sorted.every(hasGrid)) {
    const placed: Rect[] = [];
    return sorted.map((t) => {
      const { w, h } = legacyRect(t.id, t.size);
      const spot = firstFreeSpot(placed, w, h);
      const rect = { ...spot, w, h };
      if (t.visible) placed.push(rect);
      return { ...t, ...rect };
    });
  }
  const clamped = sorted.map((t) => ({
    ...t,
    ...clampRect(t as GridTile, minTileSize(t.id), MAX_COLS),
    id: t.id,
  })) as (GridTile & { id: HomeToolId })[];
  const settled = new Map(
    settle(clamped.filter((t) => t.visible)).map((t) => [t.id, t]),
  );
  return clamped.map((t) => settled.get(t.id) ?? t);
}

/** Re-derive `order` from grid reading order (visible first, top-down, start-first). */
export function orderByGrid(
  tiles: readonly HomeTileConfig[],
): HomeTileConfig[] {
  return [...tiles]
    .sort(
      (a, b) =>
        Number(b.visible) - Number(a.visible) ||
        (a.y ?? 0) - (b.y ?? 0) ||
        (a.x ?? 0) - (b.x ?? 0) ||
        a.order - b.order,
    )
    .map((t, order) => ({ ...t, order }));
}

export const DEFAULT_HOME_TILES: readonly HomeTileConfig[] = withGrid(
  HOME_TOOL_IDS.map((id, order) => ({
    id,
    visible: true,
    order,
    size: DEFAULT_TILE_SIZE[id],
  })),
);

export type ToggleHomeTileResult =
  | { ok: true; tiles: HomeTileConfig[] }
  | {
      ok: false;
      reason: 'last_visible' | 'not_found';
      message: string;
      tiles: HomeTileConfig[];
    };

/** Live (not tombstoned) value of a synced settings row, or null. */
export function readSettingValue(db: SyncDatabase, key: string): string | null {
  const row = db
    .select({ value: settings.value })
    .from(settings)
    .where(and(eq(settings.id, key), isNull(settings.deletedAt)))
    .get();
  return row?.value ?? null;
}

/**
 * Write one synced settings row (insert or update, clears a tombstone). Each row
 * merges on its own with last-write-wins in Drive sync / .zip restore.
 */
export function upsertSettingValue(
  db: SyncDatabase,
  clock: Clock,
  key: string,
  value: string,
): void {
  const now = clock.now();
  db.insert(settings)
    .values({
      id: key,
      value,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
    .onConflictDoUpdate({
      target: settings.id,
      set: {
        value,
        updatedAt: now,
        deletedAt: null,
      },
    })
    .run();
}

function parseJsonSafe(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function normalizeHomeTiles(
  raw: unknown,
  implementedTools: ReadonlySet<HomeToolId> = IMPLEMENTED_HOME_TOOLS,
): HomeTileConfig[] {
  const parsed = homeTilesSchema.safeParse(raw);
  if (!parsed.success) {
    return DEFAULT_HOME_TILES.map((tile) => ({ ...tile }));
  }

  const byId = new Map<HomeToolId, HomeTileConfig>();
  for (const tile of parsed.data) {
    if (!byId.has(tile.id)) {
      byId.set(tile.id, { ...tile });
    }
  }

  const canonicalIndex = new Map<HomeToolId, number>(
    HOME_TOOL_IDS.map((id, index) => [id, index]),
  );

  // Tools added by a newer build arrive HIDDEN: the user's Home never changes on its own.
  // What's New announces the tool and the Home editor lists it (with a «جديد» badge) so the
  // user adds it if they want. Its rect sits under the saved layout, so turning it on never
  // pushes the user's tiles around. (Fresh installs have no saved layout and get
  // DEFAULT_HOME_TILES, where every tool is visible.)
  let bottom = rows(
    [...byId.values()].filter(
      (t): t is HomeTileConfig & Rect => t.visible && hasGrid(t),
    ),
  );
  const complete = HOME_TOOL_IDS.map((id, index) => {
    const existing = byId.get(id);
    if (existing) return { ...existing };
    const base = DEFAULT_HOME_TILES.find((t) => t.id === id)!;
    const tile = { ...base, visible: false, order: index, x: 0, y: bottom };
    bottom += tile.h ?? 1;
    return tile;
  });

  complete.sort((a, b) => {
    if (a.order !== b.order) {
      return a.order - b.order;
    }
    return (canonicalIndex.get(a.id) ?? 0) - (canonicalIndex.get(b.id) ?? 0);
  });

  const reindexed = complete.map((tile, index) => ({
    ...tile,
    order: index,
  }));

  // Ensure corrupted configs cannot leave zero visible implemented tools.
  const hasVisibleImplemented = reindexed.some(
    (tile) => implementedTools.has(tile.id) && tile.visible,
  );
  if (!hasVisibleImplemented) {
    const firstImplemented = reindexed.find((tile) =>
      implementedTools.has(tile.id),
    );
    if (firstImplemented) {
      firstImplemented.visible = true;
    }
  }

  return withGrid(reindexed);
}

/** Read the syncable user profile from SQLite settings with safe canonical defaults. */
export function readUserProfile(db: SyncDatabase): UserProfile {
  const raw = readSettingValue(db, SETTINGS_KEYS.USER_PROFILE);
  if (!raw) {
    return { ...DEFAULT_USER_PROFILE };
  }
  const parsed = userProfileSchema.safeParse(parseJsonSafe(raw));
  if (!parsed.success) {
    return { ...DEFAULT_USER_PROFILE };
  }
  return {
    name: parsed.data.name.trim(),
    gender: parsed.data.gender,
  };
}

/** Persist the user's name and gender into the syncable SQLite settings table. */
export function saveUserProfile(
  db: SyncDatabase,
  clock: Clock,
  profile: UserProfile,
): UserProfile {
  const name = cleanText(profile.name);
  if (!name) {
    throw new Error('Profile name is required');
  }
  const validated = userProfileSchema.parse({
    name,
    gender: profile.gender,
  });
  upsertSettingValue(
    db,
    clock,
    SETTINGS_KEYS.USER_PROFILE,
    JSON.stringify(validated),
  );
  void pushAllWidgets(db).catch(() => {});
  return validated;
}

/** Read all 4 canonical Home tile configs from SQLite settings with safe fallback. */
export function readHomeTiles(db: SyncDatabase): HomeTileConfig[] {
  const raw = readSettingValue(db, SETTINGS_KEYS.HOME_TILES);
  if (!raw) {
    return DEFAULT_HOME_TILES.map((tile) => ({ ...tile }));
  }
  return normalizeHomeTiles(parseJsonSafe(raw));
}

/** Persist normalized Home tile configs to the syncable SQLite settings table. */
export function saveHomeTiles(
  db: SyncDatabase,
  clock: Clock,
  tiles: readonly HomeTileConfig[],
  implementedTools: ReadonlySet<HomeToolId> = IMPLEMENTED_HOME_TOOLS,
): HomeTileConfig[] {
  const normalized = normalizeHomeTiles(tiles, implementedTools);
  upsertSettingValue(
    db,
    clock,
    SETTINGS_KEYS.HOME_TILES,
    JSON.stringify(normalized),
  );
  return normalized;
}

/**
 * Filter Home tiles to implemented tools that are visible, ordered by `order` ascending.
 * All 4 tool configs remain persisted in SQLite settings even when unbuilt tools are hidden (D-06).
 */
export function getVisibleHomeTools(
  tiles: readonly HomeTileConfig[],
  implementedTools: ReadonlySet<HomeToolId> = IMPLEMENTED_HOME_TOOLS,
): HomeTileConfig[] {
  return [...tiles]
    .filter((tile) => implementedTools.has(tile.id) && tile.visible)
    .sort((a, b) => a.order - b.order);
}

/**
 * Toggle visibility of a Home tile, refusing to hide the last visible implemented tool (D-07).
 */
export function toggleHomeTileVisibility(
  db: SyncDatabase,
  clock: Clock,
  toolId: HomeToolId,
  implementedTools: ReadonlySet<HomeToolId> = IMPLEMENTED_HOME_TOOLS,
): ToggleHomeTileResult {
  const current = readHomeTiles(db);
  const target = current.find((tile) => tile.id === toolId);
  if (!target) {
    return {
      ok: false,
      reason: 'not_found',
      message: LAST_VISIBLE_TOOL_ERROR,
      tiles: current,
    };
  }

  const nextVisible = !target.visible;
  if (!nextVisible && implementedTools.has(toolId)) {
    const remainingVisibleImplemented = current.filter(
      (tile) =>
        implementedTools.has(tile.id) && tile.id !== toolId && tile.visible,
    );
    if (remainingVisibleImplemented.length === 0) {
      return {
        ok: false,
        reason: 'last_visible',
        message: LAST_VISIBLE_TOOL_ERROR,
        tiles: current,
      };
    }
  }

  const updated = current.map((tile) =>
    tile.id === toolId ? { ...tile, visible: nextVisible } : tile,
  );
  const saved = saveHomeTiles(db, clock, updated, implementedTools);
  return { ok: true, tiles: saved };
}

/**
 * Move a Home tile one step up or down and persist the deterministic 0..3 order to SQLite settings.
 */
export function moveHomeTile(
  db: SyncDatabase,
  clock: Clock,
  toolId: HomeToolId,
  direction: 'up' | 'down',
  scopeTools?: ReadonlySet<HomeToolId>,
): HomeTileConfig[] {
  const current = readHomeTiles(db);
  const eligibleIndices = current
    .map((tile, index) => ({ tile, index }))
    .filter(({ tile }) => !scopeTools || scopeTools.has(tile.id))
    .map(({ index }) => index);

  const posInScope = eligibleIndices.findIndex(
    (index) => current[index]?.id === toolId,
  );
  if (posInScope === -1) {
    return current;
  }

  const swapPosInScope = direction === 'up' ? posInScope - 1 : posInScope + 1;
  if (swapPosInScope < 0 || swapPosInScope >= eligibleIndices.length) {
    return current;
  }

  const fromIndex = eligibleIndices[posInScope]!;
  const toIndex = eligibleIndices[swapPosInScope]!;
  const next = current.map((tile) => ({ ...tile }));
  const temp = next[fromIndex]!;
  next[fromIndex] = next[toIndex]!;
  next[toIndex] = temp;

  const reindexed = next.map((tile, index) => ({ ...tile, order: index }));
  return saveHomeTiles(db, clock, reindexed);
}

/**
 * Read or lazily create the per-user deterministic verse seed stored in syncable SQLite settings.
 */
export function readOrCreateVerseSeed(db: SyncDatabase, clock: Clock): string {
  const existing = readSettingValue(db, SETTINGS_KEYS.VERSE_SEED);
  if (existing && existing.trim().length > 0) {
    return existing;
  }
  const seed = uuidv7(clock.now(), clock.rand);
  upsertSettingValue(db, clock, SETTINGS_KEYS.VERSE_SEED, seed);
  return seed;
}
