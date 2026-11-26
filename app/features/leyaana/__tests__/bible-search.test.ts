import { describe, expect, it } from 'vitest';

import { parseBibleSearch } from '../bible-search';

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

  it('returns [] for malformed input', () => {
    expect(parseBibleSearch(null)).toEqual([]);
    expect(parseBibleSearch({})).toEqual([]);
  });
});
