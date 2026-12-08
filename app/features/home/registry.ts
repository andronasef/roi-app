import {
  BookOpen,
  BookOpenCheck,
  CalendarDays,
  Crown,
  Gift,
  HandHeart,
  HeartHandshake,
  NotebookPen,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react-native';

import { ROUTES } from '../../constants/app';
import L from '../../locales';
import type { HomeToolId } from '../profile/repository';
import { S } from './strings';

export interface HomeItemDef {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  route: (typeof ROUTES)[keyof typeof ROUTES];
  /** Route search params (e.g. which ليا أنا tab to open). */
  params?: { tab: 'names' | 'blessings' };
  /** 'verse' renders the verse itself, 'peek' today's article/list (see daily.ts), 'tool' an icon card. */
  kind: 'tool' | 'verse' | 'peek';
  /** 'peek' only: show the icon card while there is no peek (e.g. no reading plan yet). */
  emptyAsTool?: boolean;
}

/**
 * Homepage Editor registry (AGENTS.md rule 1): every Home tool/widget MUST have an entry here.
 * Typed as Record<HomeToolId, …> so adding an id to HOME_TOOL_IDS fails to compile until registered.
 */
export const HOME_REGISTRY: Record<HomeToolId, HomeItemDef> = {
  dailyVerse: {
    title: L.dailyVerseBadge,
    subtitle: S.registry.dailyVerseSubtitle,
    icon: Sun,
    route: ROUTES.leyaana,
    kind: 'verse',
  },
  weeklyVerse: {
    title: L.weeklyVerseBadge,
    subtitle: S.registry.weeklyVerseSubtitle,
    icon: CalendarDays,
    route: ROUTES.leyaana,
    kind: 'verse',
  },
  leyaana: {
    title: L.leyaanaTitle,
    subtitle: L.leyaanaSubtitle,
    icon: Sparkles,
    route: ROUTES.leyaana,
    kind: 'tool',
  },
  memorize: {
    title: S.registry.memorizeTitle,
    subtitle: S.registry.memorizeSubtitle,
    icon: BookOpen,
    route: ROUTES.memorize,
    kind: 'tool',
  },
  intercession: {
    title: S.registry.intercessionTitle,
    subtitle: S.registry.intercessionSubtitle,
    icon: HeartHandshake,
    route: ROUTES.intercession,
    kind: 'tool',
  },
  gratitude: {
    title: S.registry.gratitudeTitle,
    subtitle: S.registry.gratitudeSubtitle,
    icon: NotebookPen,
    route: ROUTES.gratitude,
    kind: 'tool',
  },
  dailyBlessing: {
    title: S.registry.dailyBlessingTitle,
    subtitle: S.registry.dailyBlessingSubtitle,
    icon: Gift,
    route: ROUTES.leyaana,
    params: { tab: 'blessings' },
    kind: 'peek',
  },
  dailyName: {
    title: S.registry.dailyNameTitle,
    subtitle: S.registry.dailyNameSubtitle,
    icon: Crown,
    route: ROUTES.leyaana,
    params: { tab: 'names' },
    kind: 'peek',
  },
  prayToday: {
    title: S.registry.prayTodayTitle,
    subtitle: S.registry.prayTodaySubtitle,
    icon: HandHeart,
    route: ROUTES.intercession,
    kind: 'peek',
  },
  readingPlan: {
    title: S.registry.readingPlanTitle,
    subtitle: S.registry.readingPlanSubtitle,
    icon: BookOpenCheck,
    route: ROUTES.readingPlan,
    kind: 'peek',
    emptyAsTool: true,
  },
};
