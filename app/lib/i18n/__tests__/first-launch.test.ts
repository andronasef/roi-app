import { describe, expect, it } from 'vitest';

import { firstLaunchLanguage } from '../language';

describe('firstLaunchLanguage', () => {
  it('follows the first supported phone language on a fresh install', () => {
    expect(firstLaunchLanguage(false, ['en'])).toBe('en');
    expect(firstLaunchLanguage(false, ['fr', 'en'])).toBe('en');
    expect(firstLaunchLanguage(false, [null, 'en'])).toBe('en');
    expect(firstLaunchLanguage(false, ['ar', 'en'])).toBe('ar');
  });

  it('falls back to Arabic when nothing is supported', () => {
    expect(firstLaunchLanguage(false, ['fr'])).toBe('ar');
    expect(firstLaunchLanguage(false, [])).toBe('ar');
  });

  it('keeps Arabic for installs that already onboarded', () => {
    expect(firstLaunchLanguage(true, ['en'])).toBe('ar');
  });
});
