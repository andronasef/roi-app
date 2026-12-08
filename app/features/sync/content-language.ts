import { sql } from 'drizzle-orm';

import { currentLanguage } from '../../lib/i18n/language';
import { getContentLanguage, setContentLanguage } from '../../services/storage';
import type { Clock, SyncDatabase } from '../db/events';
import type { SyncApiClient } from './api';
import { type FirstDownloadResult, runFirstDownload } from './first-download';
import type { StagingStore } from './staging';

/** True when the stored public library is in another language than the app. */
export function needsContentLanguageRefresh(): boolean {
  return getContentLanguage() !== currentLanguage();
}

/** Call after a first download: the library now matches the app language. */
export function markContentLanguageCurrent(): void {
  setContentLanguage(currentLanguage());
}

/**
 * Verse assignments (ليا أنا) and library verses in حفظ الآيات keep their own
 * copy of a verse's ref/text. After the library is re-downloaded in another
 * language, re-copy those fields so they show in the new language too.
 * Custom (user-written) memorize verses are untouched.
 *
 * `updated_at` is left alone on purpose: this is a display copy following the
 * app language, not a user edit, so it must not win a Drive-sync merge.
 */
export function recopyVerseTextFromLibrary(db: SyncDatabase): void {
  db.run(sql`
    UPDATE verse_assignments SET
      ref = (SELECT v.ref FROM verses v WHERE v.id = verse_assignments.verse_id),
      text = (SELECT v.text FROM verses v WHERE v.id = verse_assignments.verse_id),
      text_female = (SELECT v.text_female FROM verses v WHERE v.id = verse_assignments.verse_id)
    WHERE EXISTS (SELECT 1 FROM verses v WHERE v.id = verse_assignments.verse_id)
  `);
  db.run(sql`
    UPDATE mem_verses SET
      ref = (SELECT v.ref FROM verses v WHERE v.id = mem_verses.verse_id),
      text = (SELECT v.text FROM verses v WHERE v.id = mem_verses.verse_id),
      text_female = (SELECT v.text_female FROM verses v WHERE v.id = mem_verses.verse_id)
    WHERE source = 'library'
      AND EXISTS (SELECT 1 FROM verses v WHERE v.id = mem_verses.verse_id)
  `);
}

/**
 * Re-download the whole public library in the app language (after the user
 * changed language). Runs silently in the background while the old-language
 * library stays usable; the version cursor only moves once it succeeds.
 */
export async function refreshContentLanguage(params: {
  db: SyncDatabase;
  clock: Clock;
  api: SyncApiClient;
  staging: StagingStore;
  signal?: AbortSignal;
}): Promise<FirstDownloadResult> {
  const lang = currentLanguage();
  // A staged, half-finished download may be in the old language.
  await params.staging.clear();
  const result = await runFirstDownload(params);
  recopyVerseTextFromLibrary(params.db);
  setContentLanguage(lang);
  return result;
}
