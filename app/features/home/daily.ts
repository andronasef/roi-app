import { personalize, type PersonalizeProfile } from '@roi/shared';

import type { BlessingRow } from '../leyaana/catalog';
import { stripMarkdownForCopy } from '../leyaana/copy';
import type { HomeToolId } from '../profile/repository';

/** Display-ready content of one Home content tile. */
export interface HomePeek {
  heading?: string;
  lines: string[];
}

export type HomePeeks = Partial<Record<HomeToolId, HomePeek>>;

export interface HomePeekInput {
  blessing: BlessingRow | null;
}

const EMPTY_ARTICLE = 'لسه مفيش محتوى النهارده';

/** Personalise first (name token), then strip Markdown, then flatten to one line. */
function articlePeek(
  row: { title: string; text: string; textFemale: string | null } | null,
  profile: PersonalizeProfile,
): HomePeek {
  if (!row) return { lines: [EMPTY_ARTICLE] };
  const body = stripMarkdownForCopy(personalize(row, profile))
    .replace(/\s+/g, ' ')
    .trim();
  return { heading: row.title, lines: [body] };
}

/** Pure: everything the content tiles show, built from already-loaded rows. */
export function buildHomePeeks(
  input: HomePeekInput,
  profile: PersonalizeProfile,
  // Used by the prayer tile (next task); same local day key as the تشفع widget.
  _todayKey: string,
): HomePeeks {
  return { dailyBlessing: articlePeek(input.blessing, profile) };
}
