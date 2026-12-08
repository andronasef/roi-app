import fs from 'node:fs';
import path from 'node:path';
import { localDateKey, monthKey, NAME_TOKEN, weekKey } from '@roi/shared';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../services/telemetry', () => ({
  track: vi.fn(),
}));

const mmkvStore = new Map<string, string | number | boolean>();
vi.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (k: string) => {
      const v = mmkvStore.get(k);
      return typeof v === 'string' ? v : undefined;
    },
    getNumber: (k: string) => {
      const v = mmkvStore.get(k);
      return typeof v === 'number' ? v : undefined;
    },
    getBoolean: (k: string) => {
      const v = mmkvStore.get(k);
      return typeof v === 'boolean' ? v : undefined;
    },
    set: (k: string, v: string | number | boolean) => mmkvStore.set(k, v),
    remove: (k: string) => mmkvStore.delete(k),
  }),
}));

vi.mock('react-native-android-widget', () => ({
  FlexWidget: () => null,
  TextWidget: () => null,
  requestWidgetUpdate: vi.fn(async () => {}),
}));

import { SETTINGS_KEYS } from '../../../constants/app';
import type { Clock, SyncDatabase } from '../../db/events';
import * as schema from '../../db/schema';
import {
  gratitudeId,
  gratitudeLines,
  prayerEvents,
  prayers,
  settings,
  verseAssignments,
} from '../../db/schema';
import { blessings, namesOfGod } from '../../db/schema';
import { setCurrentLanguage } from '../../../lib/i18n/language';
import { addCustomMemVerse } from '../../memorize/repository';
import {
  buildIntercessionWidgetSnapshot,
  buildIntercessionWidgetTimeline,
  buildWidgetSnapshots,
} from '../snapshot';
import { getAccent } from '../../../services/storage';
import {
  computeWidgetMetrics,
  hslToHex,
  markWidgetTapHintSeen,
  readWidgetTapHintSeen,
  resolveWidgetPalette,
} from '../theme';

const APP_ROOT = path.resolve(__dirname, '../../..');
const DRIZZLE_DIR = path.resolve(APP_ROOT, 'drizzle');

function openTestDb() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: DRIZZLE_DIR });
  return db as unknown as SyncDatabase;
}

function createClock(start = Date.UTC(2026, 10, 26, 10, 0, 0)): Clock {
  let now = start;
  return {
    now: () => (now += 1_000),
    rand: (n) => {
      const buf = new Uint8Array(n);
      for (let i = 0; i < n; i += 1) {
        buf[i] = (i * 17 + 7) & 0xff;
      }
      return buf;
    },
  };
}

function extractExportedFnParams(source: string, fnName: string): string[] {
  const fnMatch =
    source.match(
      new RegExp(`export\\s+(?:async\\s+)?function\\s+${fnName}\\s*\\(([^)]*)\\)`),
    ) ??
    source.match(
      new RegExp(`export\\s+const\\s+${fnName}\\s*=\\s*(?:async\\s+)?\\(([^)]*)\\)\\s*=>`),
    );
  expect(fnMatch).not.toBeNull();
  const rawParams = (fnMatch?.[1] ?? '').trim();
  if (!rawParams) {
    return [];
  }
  return rawParams
    .split(',')
    .map((param) => param.trim())
    .filter((param) => param.length > 0);
}

describe('widget wiring and scheme invariants', () => {
  it('registers the Android widget task handler before expo-router/entry in app/index.ts', () => {
    const indexSource = fs.readFileSync(path.join(APP_ROOT, 'index.ts'), 'utf8');
    const registerIndex = indexSource.indexOf('features/widgets/android/register');
    const routerEntryIndex = indexSource.indexOf('expo-router/entry');

    expect(registerIndex).toBeGreaterThanOrEqual(0);
    expect(routerEntryIndex).toBeGreaterThan(registerIndex);
  });

  it('builds SPIKE_WIDGET_URL from SCHEME without a hardcoded scheme literal', () => {
    const appConstants = fs.readFileSync(
      path.join(APP_ROOT, 'constants', 'app.ts'),
      'utf8',
    );
    const appJson = JSON.parse(
      fs.readFileSync(path.join(APP_ROOT, 'app.json'), 'utf8'),
    ) as { expo: { scheme: string } };

    const urlMatch = appConstants.match(
      /export\s+const\s+SPIKE_WIDGET_URL\s*=\s*([^;\n]+);/,
    );
    expect(urlMatch).not.toBeNull();
    const urlExpr = urlMatch?.[1] ?? '';

    expect(urlExpr).toContain('${SCHEME}://');
    expect(urlExpr).toContain('spike');
    expect(urlExpr).toContain('from=widget');
    expect(urlExpr).not.toContain(`${appJson.expo.scheme}://`);
  });

  it('keeps the inline iOS widgetURL aligned with app.json expo.scheme and from=widget', () => {
    const appJson = JSON.parse(
      fs.readFileSync(path.join(APP_ROOT, 'app.json'), 'utf8'),
    ) as { expo: { scheme: string } };
    const iosWidgetSource = fs.readFileSync(
      path.join(APP_ROOT, 'features', 'widgets', 'ios', 'RoiSpike.tsx'),
      'utf8',
    );

    expect(iosWidgetSource).toContain(`${appJson.expo.scheme}://spike`);
    expect(iosWidgetSource).toContain('from=widget');
  });

  it('exposes pushSpikeWidget and pushAllWidgets with matching arity on Android and iOS', () => {
    const androidUpdate = fs.readFileSync(
      path.join(APP_ROOT, 'features', 'widgets', 'update.ts'),
      'utf8',
    );
    const iosUpdate = fs.readFileSync(
      path.join(APP_ROOT, 'features', 'widgets', 'update.ios.ts'),
      'utf8',
    );

    expect(extractExportedFnParams(androidUpdate, 'pushSpikeWidget')).toHaveLength(1);
    expect(extractExportedFnParams(iosUpdate, 'pushSpikeWidget')).toHaveLength(1);
    expect(extractExportedFnParams(androidUpdate, 'pushAllWidgets')).toHaveLength(1);
    expect(extractExportedFnParams(iosUpdate, 'pushAllWidgets')).toHaveLength(1);
  });

  it('ships all 5 iOS and 5 Android warm-paper widgets with deep-links and click whitelisting', () => {
    const appJson = JSON.parse(
      fs.readFileSync(path.join(APP_ROOT, 'app.json'), 'utf8'),
    ) as { expo: { scheme: string } };
    const tools = [
      ['LeyaanaWidget', 'leyaana'],
      ['MemorizeWidget', 'memorize'],
      ['IntercessionWidget', 'intercession'],
      ['GratitudeWidget', 'gratitude'],
      ['ReadingPlanWidget', 'reading-plan'],
    ] as const;
    const config = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'app.json'), 'utf8')) as {
      expo: { plugins: unknown[] };
    };
    const pluginWidgets = (name: string) =>
      (
        config.expo.plugins.find(
          (p) => Array.isArray(p) && p[0] === name,
        ) as [string, { widgets: { name: string; previewImage?: string }[] }]
      )[1].widgets;

    for (const [widgetName, route] of tools) {
      const iosSrc = fs.readFileSync(
        path.join(APP_ROOT, 'features', 'widgets', 'ios', `${widgetName}.tsx`),
        'utf8',
      );
      const androidSrc = fs.readFileSync(
        path.join(APP_ROOT, 'features', 'widgets', 'android', `${widgetName}.tsx`),
        'utf8',
      );

      expect(iosSrc).toContain('#FFF7F0');
      expect(iosSrc).toContain('#16120D');
      expect(iosSrc).toContain(`${appJson.expo.scheme}://${route}?from=widget`);
      expect(androidSrc).toContain('resolveWidgetPalette');
      expect(androidSrc).toContain('computeWidgetMetrics');
      expect(androidSrc).toContain('${SCHEME}://' + `${route}?from=widget`);
      expect(androidSrc).toContain('OPEN_URI');
      expect(androidSrc).toContain('isRtlUi');
      expect(pluginWidgets('expo-widgets').map((w) => w.name)).toContain(widgetName);
      const android = pluginWidgets('react-native-android-widget').find((w) => w.name === widgetName);
      expect(android).toBeDefined();
      expect(fs.existsSync(path.join(APP_ROOT, android!.previewImage!))).toBe(true);
    }

    const taskHandlerSrc = fs.readFileSync(
      path.join(APP_ROOT, 'features', 'widgets', 'android', 'task-handler.tsx'),
      'utf8',
    );
    expect(taskHandlerSrc).toContain('CYCLE_LEYAANA');
    expect(taskHandlerSrc).toContain('CYCLE_MEMORIZE');
    expect(taskHandlerSrc).toContain('markWidgetTapHintSeen');
    expect(taskHandlerSrc).toContain('useNewConnection: true');
    expect(taskHandlerSrc).toContain('closeAsync');
    for (const [widgetName] of tools) {
      expect(taskHandlerSrc).toContain(`'${widgetName}'`);
    }
  });
});

describe('buildWidgetSnapshots', () => {
  it('returns Egyptian Arabic empty-state copy when database has no user data', async () => {
    const db = openTestDb();
    const now = new Date(Date.UTC(2026, 10, 26, 10, 0, 0));

    const snapshots = await buildWidgetSnapshots(db, now);

    expect(snapshots.leyaana.daily).toBeNull();
    expect(snapshots.leyaana.weekly).toBeNull();
    expect(snapshots.leyaana.monthly).toBeNull();
    expect(snapshots.leyaana.name).toBeNull();
    expect(snapshots.leyaana.blessing).toBeNull();
    expect(snapshots.leyaana.emptyText).toBe('افتح ليا أنا عشان تقرأ آيتك');

    expect(snapshots.memorize.dueCount).toBe(0);
    expect(snapshots.memorize.verses).toEqual([]);
    expect(snapshots.memorize.emptyText).toBe('ضيف أول آية في حفظ الآيات');

    expect(snapshots.intercession.prayers).toEqual([]);
    expect(snapshots.intercession.remainingCount).toBe(0);
    expect(snapshots.intercession.emptyText).toBe('أضف صلاة في تشفع عشان تظهر هنا');

    expect(snapshots.gratitude.writtenToday).toBe(false);
    expect(snapshots.gratitude.statusLabel).toBe('النهاردة');
    expect(snapshots.gratitude.line).toBeNull();
    expect(snapshots.gratitude.emptyText).toBe('اكتب سطر شكر النهاردة في روعي');

    expect(snapshots.leyaana.title).toBe('ليا أنا');
    expect(snapshots.leyaana.locale).toBe('ar');
    expect(snapshots.memorize.title).toBe('حفظ الآيات');
    expect(snapshots.memorize.dueLabel).toBe('مفيش مراجعة النهاردة ✓');
    expect(snapshots.intercession.title).toBe('تشفع');
    expect(snapshots.intercession.badgeLabel).toBe('تم ✓');
    expect(snapshots.gratitude.title).toBe('دفتر الشكر');
  });

  it('builds English widget labels (and Western digits) when the app language is English', async () => {
    const db = openTestDb();
    const now = new Date(Date.UTC(2026, 10, 26, 10, 0, 0));
    db.insert(verseAssignments)
      .values({
        id: 'en-daily',
        periodType: 'daily',
        periodKey: localDateKey(now),
        verseId: 'v-en',
        ref: 'Psalm 23:1',
        text: 'The Lord is my shepherd',
        textFemale: null,
        assignedAt: now.getTime(),
        createdAt: now.getTime(),
        updatedAt: now.getTime(),
        deletedAt: null,
      })
      .run();
    for (let i = 0; i < 3; i += 1) {
      db.insert(prayers)
        .values({
          id: `en-p${i}`,
          body: `Prayer ${i}`,
          personName: `Person ${i}`,
          sinceLocalDate: localDateKey(now),
          pinnedAt: null,
          answeredAt: null,
          outcome: null,
          createdAt: now.getTime() + i,
          updatedAt: now.getTime() + i,
          deletedAt: null,
        })
        .run();
    }

    setCurrentLanguage('en');
    try {
      const snapshots = await buildWidgetSnapshots(db, now);

      expect(snapshots.leyaana.title).toBe('For Me');
      expect(snapshots.leyaana.locale).toBe('en');
      expect(snapshots.leyaana.daily?.label).toBe('Verse of the day');
      expect(snapshots.leyaana.tapHint).toMatch(/^Tap /);
      expect(snapshots.memorize.title).toBe('Memorize');
      expect(snapshots.memorize.dueLabel).toBe('No reviews today ✓');
      expect(snapshots.memorize.emptyText).toBe('Add your first verse in Memorize');
      expect(snapshots.intercession.title).toBe('Intercession');
      expect(snapshots.intercession.remainingCountArabic).toBe('3');
      expect(snapshots.intercession.badgeLabel).toBe('3 today');
      expect(snapshots.gratitude.title).toBe('Gratitude Journal');
      expect(snapshots.gratitude.statusLabel).toBe('Today');
      expect(snapshots.gratitude.emptyText).toMatch(/Ro'i$/);

      const all = JSON.stringify(snapshots);
      expect(all).not.toMatch(/[؀-ۿ]/);
    } finally {
      setCurrentLanguage('ar');
    }
  });

  it('builds personalized direct-content snapshots for all 4 widgets', async () => {
    const db = openTestDb();
    const nowMs = Date.UTC(2026, 10, 26, 10, 0, 0);
    const now = new Date(nowMs);
    const clock = createClock(nowMs);
    const todayKey = localDateKey(now);

    db.insert(settings)
      .values({
        id: SETTINGS_KEYS.USER_PROFILE,
        value: JSON.stringify({ name: 'مريم', gender: 'female' }),
        createdAt: nowMs,
        updatedAt: nowMs,
        deletedAt: null,
      })
      .run();

    db.insert(verseAssignments)
      .values([
        {
          id: 'va-daily',
          periodType: 'daily',
          periodKey: todayKey,
          verseId: 'v-1',
          ref: 'مزمور ٢٣: ١',
          text: `الرب راعي يا ${NAME_TOKEN}`,
          textFemale: `الرب راعيكي يا ${NAME_TOKEN}`,
          assignedAt: nowMs,
          createdAt: nowMs,
          updatedAt: nowMs,
          deletedAt: null,
        },
        {
          id: 'va-weekly',
          periodType: 'weekly',
          periodKey: weekKey(now, 6),
          verseId: 'v-2',
          ref: 'إشعياء ٤١: ١٠',
          text: `لا تخف يا ${NAME_TOKEN}`,
          textFemale: `لا تخافي يا ${NAME_TOKEN}`,
          assignedAt: nowMs,
          createdAt: nowMs,
          updatedAt: nowMs,
          deletedAt: null,
        },
        {
          id: 'va-monthly',
          periodType: 'monthly',
          periodKey: monthKey(now),
          verseId: 'v-3',
          ref: 'فيلبي ٤: ١٣',
          text: `أستطيع كل شيء يا ${NAME_TOKEN}`,
          textFemale: `تستطيعين كل شيء يا ${NAME_TOKEN}`,
          assignedAt: nowMs,
          createdAt: nowMs,
          updatedAt: nowMs,
          deletedAt: null,
        },
      ])
      .run();

    await addCustomMemVerse(db, clock, {
      ref: 'يوحنا ٣: ١٦',
      text: 'لأنه هكذا أحب الله العالم',
      category: 'محبة',
    });

    for (let i = 1; i <= 6; i += 1) {
      db.insert(prayers)
        .values({
          id: `prayer-${i}`,
          body: `صلاة رقم ${i}`,
          personName: `شخص ${i}`,
          sinceLocalDate: todayKey,
          pinnedAt: null,
          answeredAt: null,
          outcome: null,
          createdAt: nowMs + i,
          updatedAt: nowMs + i,
          deletedAt: null,
        })
        .run();
    }

    db.insert(gratitudeLines)
      .values({
        id: gratitudeId(todayKey),
        localDate: todayKey,
        body: 'أشكرك يا رب على سلامك اليوم',
        createdAt: nowMs,
        updatedAt: nowMs,
        deletedAt: null,
      })
      .run();

    const snapshots = await buildWidgetSnapshots(db, now);

    expect(snapshots.leyaana.daily?.text).toBe('الرب راعيكي يا مريم');
    expect(snapshots.leyaana.weekly?.text).toBe('لا تخافي يا مريم');
    expect(snapshots.leyaana.monthly?.text).toBe('تستطيعين كل شيء يا مريم');

    expect(snapshots.memorize.dueCount).toBe(1);
    expect(snapshots.memorize.dueCountArabic).toBe('١');
    expect(snapshots.memorize.dueLabel).toBe('١ للمراجعة');
    expect(snapshots.memorize.verses).toHaveLength(1);
    expect(snapshots.memorize.verses[0]?.ref).toBe('يوحنا ٣: ١٦');

    expect(snapshots.intercession.prayers).toHaveLength(5);
    expect(snapshots.intercession.remainingCount).toBe(5);
    expect(snapshots.intercession.remainingCountArabic).toBe('٥');
    expect(snapshots.intercession.prayers[0]?.personName).toMatch(/^شخص /);

    expect(snapshots.gratitude.writtenToday).toBe(true);
    expect(snapshots.gratitude.statusLabel).toBe('اتكتب النهاردة ✓');
    expect(snapshots.gratitude.line).toBe('أشكرك يا رب على سلامك اليوم');
  });
});

describe('widget theme, responsive metrics, and tap hint', () => {
  it('resolves user accent, and forced theme into #RRGGBB hex palettes', () => {
    expect(hslToHex('0 0% 100%')).toBe('#FFFFFF');
    expect(hslToHex('0 0% 0%')).toBe('#000000');

    const blueLight = resolveWidgetPalette(
      { theme: 'system', accent: 'blue', customAccent: '200 60% 45%' },
      'light',
    );
    const defaultLight = resolveWidgetPalette(
      { theme: 'system', accent: 'default', customAccent: '200 60% 45%' },
      'light',
    );
    expect(blueLight.bg).not.toBe(defaultLight.bg);
    expect(blueLight.accent).not.toBe(defaultLight.accent);
    expect(blueLight.bg).toMatch(/^#[0-9A-F]{6}$/);

    // Forced dark theme returns dark colors even when system colorScheme is light.
    const forcedDark = resolveWidgetPalette(
      { theme: 'dark', accent: 'rose', customAccent: '200 60% 45%' },
      'light',
    );
    const systemDark = resolveWidgetPalette(
      { theme: 'system', accent: 'rose', customAccent: '200 60% 45%' },
      'dark',
    );
    expect(forcedDark).toEqual(systemDark);
  });

  it('migrates the legacy surface preset into the seed once', () => {
    const run = (legacy: string, accent?: string) => {
      mmkvStore.clear();
      mmkvStore.set('pref.theme_preset', legacy);
      if (accent) mmkvStore.set('pref.accent', accent);
      return getAccent();
    };
    expect(run('vibrant')).toBe('blue');
    expect(mmkvStore.get('pref.accent')).toBe('blue');
    expect(mmkvStore.has('pref.theme_preset')).toBe(false);
    expect(getAccent()).toBe('blue');
    expect(run('vibrant', 'rose')).toBe('rose');
    expect(run('warm')).toBe('default');
    expect(mmkvStore.has('pref.theme_preset')).toBe(false);
  });

  it('scales typography, line limits, and visible items with widget dimensions', () => {
    const small = computeWidgetMetrics({ width: 140, height: 115 });
    const medium = computeWidgetMetrics({ width: 230, height: 155 });
    const large = computeWidgetMetrics({ width: 320, height: 280 });

    expect(small.compact).toBe(true);
    expect(large.expanded).toBe(true);
    expect(small.verseFontSize).toBeLessThan(medium.verseFontSize);
    expect(medium.verseFontSize).toBeLessThan(large.verseFontSize);
    expect(small.maxLines).toBeLessThan(large.maxLines);
    expect(small.maxVisiblePrayers).toBeLessThanOrEqual(large.maxVisiblePrayers);
    expect(computeWidgetMetrics({ width: 320, height: 480 }).maxVisiblePrayers).toBeGreaterThan(5);
  });

  it('tracks first-time tap hint state per widget', () => {
    mmkvStore.clear();
    expect(readWidgetTapHintSeen('leyaana')).toBe(false);
    expect(readWidgetTapHintSeen('memorize')).toBe(false);

    markWidgetTapHintSeen('leyaana');
    expect(readWidgetTapHintSeen('leyaana')).toBe(true);
    expect(readWidgetTapHintSeen('memorize')).toBe(false);
  });
});

describe('Leyaana widget name of God and blessing', () => {
  it('adds today name of God and blessing as cycle entries', async () => {
    const db = openTestDb();
    const base = { createdAt: 1, updatedAt: 1, version: 1 };
    (db as any)
      .insert(namesOfGod)
      .values({ id: 'n1', title: 'الراعي', text: '**الرب** راعيّ', ...base })
      .run();
    (db as any)
      .insert(blessings)
      .values({
        id: 'b1',
        title: 'سلام',
        text: 'سلامي أعطيكم',
        verseRef: 'يوحنا ١٤: ٢٧',
        ...base,
      })
      .run();

    const { leyaana } = await buildWidgetSnapshots(
      db,
      new Date(Date.UTC(2026, 10, 26, 10, 0, 0)),
    );

    expect(leyaana.name).toMatchObject({
      period: 'name',
      text: 'الرب راعيّ',
      ref: 'الراعي',
    });
    expect(leyaana.blessing).toMatchObject({
      period: 'blessing',
      ref: 'سلام — يوحنا ١٤: ٢٧',
    });
  });
});

describe('intercession widget selection', () => {
  const nowMs = Date.UTC(2026, 10, 26, 10, 0, 0);
  const now = new Date(nowMs);
  const todayKey = localDateKey(now);

  function seed(db: SyncDatabase, unpinned: number, pinned: number) {
    const row = (id: string, i: number, pinnedAt: number | null) => ({
      id,
      body: `صلاة ${id}`,
      personName: `شخص ${id}`,
      sinceLocalDate: todayKey,
      pinnedAt,
      answeredAt: null,
      outcome: null,
      createdAt: nowMs - 10 * 86_400_000 + i,
      updatedAt: nowMs,
      deletedAt: null,
    });
    for (let i = 0; i < unpinned; i += 1) {
      db.insert(prayers).values(row(`u${i}`, i, null)).run();
    }
    for (let i = 0; i < pinned; i += 1) {
      db.insert(prayers).values(row(`p${i}`, i, 100 + i)).run();
    }
  }

  it('shows all pinned first then 5 unpinned, stable on repeat builds', () => {
    const db = openTestDb();
    seed(db, 8, 2);
    const a = buildIntercessionWidgetSnapshot(db, now);
    expect(a.prayers).toHaveLength(7);
    expect(a.prayers.slice(0, 2).map((p) => p.id)).toEqual(['p0', 'p1']);
    expect(a.remainingCount).toBe(7);
    expect(buildIntercessionWidgetSnapshot(db, now).prayers.map((p) => p.id)).toEqual(
      a.prayers.map((p) => p.id),
    );
  });

  it('sinks a prayed pick without changing the set and drops the badge', () => {
    const db = openTestDb();
    seed(db, 8, 2);
    const a = buildIntercessionWidgetSnapshot(db, now);
    const target = a.prayers[2]!.id;
    db.insert(prayerEvents)
      .values({
        id: 'ev1',
        prayerId: target,
        localDate: todayKey,
        prayedAt: nowMs,
        note: null,
        createdAt: nowMs,
        updatedAt: nowMs,
        deletedAt: null,
      })
      .run();
    const b = buildIntercessionWidgetSnapshot(db, now);
    expect([...b.prayers.map((p) => p.id)].sort()).toEqual(
      [...a.prayers.map((p) => p.id)].sort(),
    );
    expect(b.prayers.at(-1)!.id).toBe(target);
    expect(b.remainingCount).toBe(6);
  });

  it('builds a 7-day iOS timeline that matches per-day snapshots', () => {
    const db = openTestDb();
    seed(db, 10, 1);
    db.insert(prayerEvents)
      .values({
        id: 'ev1',
        prayerId: 'p0',
        prayedAt: nowMs,
        localDate: todayKey,
        note: null,
        createdAt: nowMs,
        updatedAt: nowMs,
        deletedAt: null,
      })
      .run();
    const tl = buildIntercessionWidgetTimeline(db, now);
    expect(tl).toHaveLength(7);
    expect(tl[0]!.date.getTime()).toBe(nowMs);
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    expect(tl[1]!.date.getTime()).toBe(nextMidnight.getTime());
    for (const entry of tl) {
      expect(entry.props).toEqual(buildIntercessionWidgetSnapshot(db, entry.date));
      expect(entry.props.prayers.map((p) => p.id)).toContain('p0');
    }
    // prayed marks are today-only: p0 sinks today, future days count all 6 as unprayed
    expect(tl[0]!.props.remainingCount).toBe(5);
    expect(tl[1]!.props.remainingCount).toBe(6);
    expect(tl[1]!.props.prayers[0]!.id).toBe('p0');
  });
});
