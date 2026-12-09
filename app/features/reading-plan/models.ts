import { localDigits } from '../../lib/i18n/language';
import {
  addDays,
  cachedSchedule,
  chapterKey,
  dayIndex,
  groupChapters,
  isRun,
  scopeOf,
  type ChapterRef,
} from './schedule';
import { bookName, readingStrings } from './strings';

/** A reading-plan attempt as the app uses it (books parsed from `books_json`). */
export interface ReadingPlan {
  id: string;
  createdAt: number;
  updatedAt: number;
  /** Book indexes 0..65, canon order. */
  books: number[];
  days: number;
  /** Local 'YYYY-MM-DD' of day 1. */
  startDate: string;
  failedAt: number | null;
}

export type PlanState = 'active' | 'soon' | 'done' | 'failed';

export interface PlanInfo {
  /** Day-by-day chapters. */
  schedule: ChapterRef[][];
  total: number;
  read: number;
  /** 0-based day index of today (negative before the start, >= days after the end). */
  dayIndex: number;
  endDate: string;
  state: PlanState;
  /** 0..1 */
  progress: number;
  /** Today's chapters, or null outside the plan's days. */
  today: ChapterRef[] | null;
  /** Unread chapters of the days before today. */
  missed: ChapterRef[];
  /** Tomorrow's chapters, or null when tomorrow is outside the plan. */
  tomorrow: ChapterRef[] | null;
  /**
   * > 0 = unread chapters from earlier days; < 0 = chapters of later days already
   * read (only when nothing is missed). Today's chapters don't count. Shown gently.
   */
  behind: number;
}

export const MIN_DAYS = 1;
export const MAX_DAYS = 3650;
export const DAY_PRESETS = [7, 30, 90, 365] as const;

/** Pure: everything the views show for one plan on `todayKey`. */
export function planInfo(
  plan: Pick<ReadingPlan, 'books' | 'days' | 'startDate' | 'failedAt'>,
  readKeys: ReadonlySet<string>,
  todayKey: string,
): PlanInfo {
  const schedule = cachedSchedule(plan.books, plan.days);
  const flat = schedule.flat();
  const read = flat.filter((x) => readKeys.has(chapterKey(x))).length;
  const di = dayIndex(plan.startDate, todayKey);
  const days = schedule.length;
  const state: PlanState =
    plan.failedAt !== null
      ? 'failed'
      : flat.length > 0 && read === flat.length
        ? 'done'
        : di < 0
          ? 'soon'
          : 'active';
  const pastDays = Math.max(0, Math.min(di, days));
  const missed = schedule
    .slice(0, pastDays)
    .flat()
    .filter((x) => !readKeys.has(chapterKey(x)));
  // Today's own chapters never count either way: only earlier days put you behind,
  // and only later days' chapters put you ahead.
  const readAhead = schedule
    .slice(Math.max(0, di + 1))
    .flat()
    .filter((x) => readKeys.has(chapterKey(x))).length;
  return {
    schedule,
    total: flat.length,
    read,
    dayIndex: di,
    endDate: addDays(plan.startDate, days - 1),
    state,
    progress: flat.length ? read / flat.length : 0,
    today: di >= 0 && di < days ? schedule[di]! : null,
    missed,
    tomorrow: di >= 0 && di + 1 < days ? schedule[di + 1]! : null,
    behind: missed.length > 0 ? missed.length : -readAhead,
  };
}

const RANK: Record<PlanState, number> = { active: 0, soon: 1, done: 2, failed: 3 };

/** Attempts list order: active, not started, done, stopped; newest first within each. */
export function sortPlans<T extends { plan: ReadingPlan; info: PlanInfo }>(
  items: readonly T[],
): T[] {
  return [...items].sort(
    (a, b) =>
      RANK[a.info.state] - RANK[b.info.state] || b.plan.createdAt - a.plan.createdAt,
  );
}

/**
 * The plan the «النهارده» tab, Home and widgets show: the user's pick if it is not
 * stopped, else the newest active one, else one not started yet, else any live one.
 */
export function pickCurrentPlan<T extends { plan: ReadingPlan; info: PlanInfo }>(
  items: readonly T[],
  preferredId: string | null,
): T | null {
  const live = items.filter((x) => x.info.state !== 'failed');
  return (
    live.find((x) => x.plan.id === preferredId) ??
    sortPlans(live).find((x) => x.info.state === 'active') ??
    sortPlans(live).find((x) => x.info.state === 'soon') ??
    sortPlans(live)[0] ??
    null
  );
}

/** «الكتاب المقدس كله» / «العهد الجديد» / «يونان» / «١٢ سفر». */
export function scopeName(books: readonly number[]): string {
  const S = readingStrings();
  switch (scopeOf(books)) {
    case 'all':
      return S.scopeWhole;
    case 'ot':
      return S.scopeOt;
    case 'nt':
      return S.scopeNt;
    default: {
      const sorted = [...new Set(books)].sort((a, b) => a - b);
      return sorted.length <= 3
        ? sorted.map(bookName).join(S.listJoin)
        : S.scopeBooks(sorted.length);
    }
  }
}

/** «العهد الجديد في ٣ شهور» / "New Testament in 3 months". */
export function planTitle(plan: Pick<ReadingPlan, 'books' | 'days'>): string {
  const S = readingStrings();
  return S.planTitle(scopeName(plan.books), S.duration(plan.days));
}

/** «يوحنا ٣–٤» / «يوحنا ٣» / «يوحنا ٣، ٥» for one same-book group. */
export function groupLabel(g: { b: number; cs: readonly number[] }): string {
  const S = readingStrings();
  const book = bookName(g.b);
  if (g.cs.length > 1 && isRun(g.cs)) {
    return `${book} ${S.chapterRange(g.cs[0]!, g.cs.at(-1)!)}`;
  }
  return `${book} ${g.cs.map((c) => localDigits(c)).join(S.listSep)}`;
}

/** One line for a list of chapters: «تكوين ٥٠، خروج ١–٢». */
export function readingLine(list: readonly ChapterRef[]): string {
  return groupChapters(list).map(groupLabel).join(readingStrings().listSep);
}

/** Gentle status line: done / from earlier days / ahead / on track. */
export function statusLine(info: PlanInfo): string {
  const S = readingStrings();
  if (info.state === 'done') return S.statusDone;
  if (info.behind > 0) return S.statusBehind(info.behind);
  if (info.behind < 0) return S.statusAhead(-info.behind);
  return S.statusOnTrack;
}

export type TodayKind = 'today' | 'todayDone' | 'rest' | 'soon' | 'over' | 'done';

export interface TodaySummary {
  kind: TodayKind;
  /** Chapters the line names: today's, the first day's (soon), or what is left (over). */
  chapters: ChapterRef[];
  /** Unread chapters among `chapters`. */
  unread: number;
}

/** What "today" means for a plan, shared by the Home tile and the widgets. */
export function describeToday(info: PlanInfo, readKeys: ReadonlySet<string>): TodaySummary {
  const unreadOf = (list: readonly ChapterRef[]) =>
    list.filter((x) => !readKeys.has(chapterKey(x))).length;
  if (info.state === 'done') return { kind: 'done', chapters: [], unread: 0 };
  if (info.state === 'soon') {
    const first = info.schedule.find((d) => d.length > 0) ?? [];
    return { kind: 'soon', chapters: first, unread: unreadOf(first) };
  }
  if (info.today === null) {
    return { kind: 'over', chapters: info.missed, unread: info.missed.length };
  }
  if (info.today.length === 0) return { kind: 'rest', chapters: [], unread: 0 };
  const unread = unreadOf(info.today);
  return { kind: unread ? 'today' : 'todayDone', chapters: info.today, unread };
}
