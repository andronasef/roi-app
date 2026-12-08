import { describe, expect, it } from 'vitest';

import {
  isAppLanguage,
  localizeContentItem,
  parseContentTranslations,
} from '../languages';

const verse = { id: 'v1', ref: 'يوحنا ٣: ١٦', text: 'نص', textFemale: 'نصك' };

describe('content languages', () => {
  it('validates language codes', () => {
    expect(isAppLanguage('ar')).toBe(true);
    expect(isAppLanguage('en')).toBe(true);
    expect(isAppLanguage('fr')).toBe(false);
    expect(isAppLanguage(undefined)).toBe(false);
  });

  it('parses stored translations and never throws', () => {
    expect(parseContentTranslations('{"en":{"text":"Hi"}}')).toEqual({
      en: { text: 'Hi' },
    });
    expect(parseContentTranslations('not json')).toEqual({});
    expect(parseContentTranslations(null)).toEqual({});
    // Unsupported languages are dropped.
    expect(parseContentTranslations('{"fr":{"text":"Salut"}}')).toEqual({});
  });

  it('keeps Arabic as is', () => {
    expect(localizeContentItem(verse, { en: { text: 'For God' } }, 'ar')).toBe(verse);
  });

  it('replaces translated fields and falls back per field', () => {
    const out = localizeContentItem(verse, { en: { text: 'For God so loved' } }, 'en');
    expect(out.text).toBe('For God so loved');
    // ref not translated: Arabic fallback.
    expect(out.ref).toBe('يوحنا ٣: ١٦');
    // female variant not translated: dropped, never mixed with Arabic.
    expect(out.textFemale).toBeNull();
  });

  it('uses the translated female variant and ref when present', () => {
    const out = localizeContentItem(
      verse,
      { en: { text: 'You', textFemale: 'You (f)', ref: 'John 3:16' } },
      'en',
    );
    expect(out).toMatchObject({ text: 'You', textFemale: 'You (f)', ref: 'John 3:16' });
  });

  it('returns the Arabic item when there is no translation', () => {
    expect(localizeContentItem(verse, {}, 'en')).toEqual(verse);
  });
});
