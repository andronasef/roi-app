import { describe, expect, it } from 'vitest';

import { setCurrentLanguage } from '../../../lib/i18n/language';
import { bibleModuleFor, parseBibleSearch, searchBible } from '../bible-search';

describe('parseBibleSearch', () => {
  it('flattens verses, trims the book name, strips HTML and uses Arabic digits', () => {
    const json = {
      results: [
        {
          book_name: 'مزمور ',
          verses: { svd: { '23': { '1': { chapter: 23, verse: 1, text: 'الرب <i>راعي</i>' } } } },
        },
        { book_name: 'x', verses: {} },
      ],
    };
    expect(parseBibleSearch(json)).toEqual([{ ref: 'مزمور ٢٣: ١', text: 'الرب راعي' }]);
  });

  it('uses the KJV module and Western digits for English', () => {
    const json = {
      results: [
        {
          book_name: 'Psalms',
          verses: { kjv: { '23': { '1': { chapter: 23, verse: 1, text: 'The LORD is my shepherd' } } } },
        },
      ],
    };
    expect(parseBibleSearch(json, 'kjv')).toEqual([
      { ref: 'Psalms 23:1', text: 'The LORD is my shepherd' },
    ]);
    expect(bibleModuleFor('en')).toBe('kjv');
    expect(bibleModuleFor('ar')).toBe('svd');
  });

  it('requests the module for the app language', async () => {
    const urls: string[] = [];
    const fakeFetch = (async (url: string) => {
      urls.push(url);
      return { ok: true, json: async () => ({ results: [] }) };
    }) as unknown as typeof fetch;
    await searchBible('love', fakeFetch);
    setCurrentLanguage('en');
    try {
      await searchBible('love', fakeFetch);
    } finally {
      setCurrentLanguage('ar');
    }
    expect(urls[0]).toContain('bible=svd&');
    expect(urls[1]).toContain('bible=kjv&');
  });

  it('returns [] for malformed input', () => {
    expect(parseBibleSearch(null)).toEqual([]);
    expect(parseBibleSearch({})).toEqual([]);
  });
});
