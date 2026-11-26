import {
  BookOpen,
  CalendarDays,
  HeartHandshake,
  NotebookPen,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react-native';

import { ROUTES } from '../../constants/app';
import ar from '../../locales/ar.json';
import type { HomeToolId } from '../profile/repository';

export interface HomeItemDef {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  route: (typeof ROUTES)[keyof typeof ROUTES];
  /** 'verse' items render the verse itself; 'tool' items render an icon card. */
  kind: 'tool' | 'verse';
}

/**
 * Homepage Editor registry (AGENTS.md rule 1): every Home tool/widget MUST have an entry here.
 * Typed as Record<HomeToolId, …> so adding an id to HOME_TOOL_IDS fails to compile until registered.
 */
export const HOME_REGISTRY: Record<HomeToolId, HomeItemDef> = {
  dailyVerse: {
    title: ar.dailyVerseBadge,
    subtitle: 'آية النهاردة',
    icon: Sun,
    route: ROUTES.leyaana,
    kind: 'verse',
  },
  weeklyVerse: {
    title: ar.weeklyVerseBadge,
    subtitle: 'آية الأسبوع',
    icon: CalendarDays,
    route: ROUTES.leyaana,
    kind: 'verse',
  },
  leyaana: {
    title: ar.leyaanaTitle,
    subtitle: ar.leyaanaSubtitle,
    icon: Sparkles,
    route: ROUTES.leyaana,
    kind: 'tool',
  },
  memorize: {
    title: 'حفظ الآيات',
    subtitle: 'مراجعة يومية بالآيات المحفوظة',
    icon: BookOpen,
    route: ROUTES.memorize,
    kind: 'tool',
  },
  intercession: {
    title: 'تشفع',
    subtitle: 'متابعة صلواتك عن الناس',
    icon: HeartHandshake,
    route: ROUTES.intercession,
    kind: 'tool',
  },
  gratitude: {
    title: 'دفتر الشكر',
    subtitle: 'سطر شكر كل يوم',
    icon: NotebookPen,
    route: ROUTES.gratitude,
    kind: 'tool',
  },
};
