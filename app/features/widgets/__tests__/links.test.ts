import { describe, expect, it } from 'vitest';

import appJson from '../../../app.json';
import {
  intercessionPrayerLink,
  leyaanaItemLink,
  memorizeVerseLink,
} from '../links';

const S = appJson.expo.scheme;

describe('widget deep links open the exact item', () => {
  it('memorize verse → its practice screen', () => {
    expect(memorizeVerseLink('v 1')).toBe(
      `${S}://memorize/practice?memVerseId=v%201&from=widget`,
    );
  });

  it('prayer → its detail screen', () => {
    expect(intercessionPrayerLink('p1')).toBe(
      `${S}://intercession/prayer?id=p1&from=widget`,
    );
  });

  it('ليا أنا item → its tab (and card for weekly/monthly)', () => {
    expect(leyaanaItemLink('name')).toBe(`${S}://leyaana?tab=names&from=widget`);
    expect(leyaanaItemLink('blessing')).toBe(
      `${S}://leyaana?tab=blessings&from=widget`,
    );
    expect(leyaanaItemLink('daily')).toBe(
      `${S}://leyaana?tab=verses&focus=daily&from=widget`,
    );
    expect(leyaanaItemLink('monthly')).toBe(
      `${S}://leyaana?tab=verses&focus=monthly&from=widget`,
    );
  });
});
