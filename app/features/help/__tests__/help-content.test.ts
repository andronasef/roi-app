import { describe, expect, it, vi } from 'vitest';

import {
  isToolId,
  resolveGenderedText,
  resolveToolId,
  TOOL_HELP_CONTENT,
  TOOL_IDS,
} from '../help-content';

describe('TOOL_HELP_CONTENT', () => {
  it('defines complete gender-aware help content for every tool', () => {
    expect(TOOL_IDS).toEqual(['leyaana', 'memorize', 'intercession', 'gratitude', 'readingPlan']);

    for (const id of TOOL_IDS) {
      const entry = TOOL_HELP_CONTENT[id];
      expect(entry).toBeDefined();
      expect(entry.id).toBe(id);
      expect(entry.title.trim().length).toBeGreaterThan(0);

      expect(entry.purpose.male.trim().length).toBeGreaterThan(0);
      expect(entry.purpose.female.trim().length).toBeGreaterThan(0);

      expect(entry.steps.length).toBeGreaterThanOrEqual(3);
      expect(entry.steps.length).toBeLessThanOrEqual(4);
      for (const step of entry.steps) {
        expect(step.targetKey.trim().length).toBeGreaterThan(0);
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(resolveGenderedText(step.body, 'male').trim().length).toBeGreaterThan(0);
        expect(resolveGenderedText(step.body, 'female').trim().length).toBeGreaterThan(0);
      }

      expect(resolveGenderedText(entry.emptyState.heading, 'male').trim().length).toBeGreaterThan(0);
      expect(entry.emptyState.body.male.trim().length).toBeGreaterThan(0);
      expect(entry.emptyState.body.female.trim().length).toBeGreaterThan(0);
      expect(entry.emptyState.cta.trim().length).toBeGreaterThan(0);

      expect(entry.faqs.length).toBeGreaterThanOrEqual(3);
      for (const faq of entry.faqs) {
        expect(faq.id.trim().length).toBeGreaterThan(0);
        expect(faq.chipLabel.trim().length).toBeGreaterThan(0);
        expect(faq.question.trim().length).toBeGreaterThan(0);
        expect(resolveGenderedText(faq.answer, 'male').trim().length).toBeGreaterThan(0);
        expect(resolveGenderedText(faq.answer, 'female').trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('matches 07-UI-SPEC emptyState copy for all 4 tools', () => {
    expect(TOOL_HELP_CONTENT.leyaana.emptyState).toEqual({
      heading: 'مفيش عناصر هنا لسه',
      body: {
        male: 'أي آية أو اسم من أسماء الله أو بركة تحفظها بالنجمة ⭐ هتتجمع هنا عشان ترجع لها بسهولة.',
        female: 'أي آية أو اسم من أسماء الله أو بركة تحفظيها بالنجمة ⭐ هتتجمع هنا عشان ترجعي لها بسهولة.',
      },
      cta: 'تصفح ليا أنا',
    });

    expect(TOOL_HELP_CONTENT.memorize.emptyState).toEqual({
      heading: 'ابدأ رحلة حفظ الآيات',
      body: {
        male: 'اختار آية من مكتبة روعي أو ضيف آية خاصة بيك عشان تراجعها يومياً من غير ضغط.',
        female: 'اختاري آية من مكتبة روعي وضيفي آية خاصة بيكي عشان تراجعيها يومياً من غير ضغط.',
      },
      cta: 'أضف أول آية',
    });

    expect(TOOL_HELP_CONTENT.intercession.emptyState).toEqual({
      heading: 'قائمة صلواتك فاضية لسه',
      body: {
        male: 'سجّل هنا الأشخاص والمواضيع اللي بتصلي عشانها، وروعي هيفكّرك بالصلوات اللي بقالها كتير.',
        female: 'سجّلي هنا الأشخاص والمواضيع اللي بتصلي عشانها، وروعي هيفكّرك بالصلوات اللي بقالها كتير.',
      },
      cta: 'أضف أول صلاة',
    });

    expect(TOOL_HELP_CONTENT.gratitude.emptyState).toEqual({
      heading: 'لسه مفيش سطور شكر',
      body: {
        male: 'اكتب سطر واحد كل يوم لحاجة شاكر ربنا عليها، ومع الوقت هتشوف رحلتك كلها هنا.',
        female: 'اكتبي سطر واحد كل يوم لحاجة شاكرة ربنا عليها، ومع الوقت هتشوفي رحلتك كلها هنا.',
      },
      cta: 'اكتب شكر النهاردة',
    });
  });

  it('validates route params safely with isToolId and resolveToolId', () => {
    expect(isToolId('leyaana')).toBe(true);
    expect(isToolId('memorize')).toBe(true);
    expect(isToolId('intercession')).toBe(true);
    expect(isToolId('gratitude')).toBe(true);
    expect(isToolId('readingPlan')).toBe(true);

    expect(isToolId('unknown')).toBe(false);
    expect(isToolId('')).toBe(false);
    expect(isToolId(undefined)).toBe(false);
    expect(isToolId(null)).toBe(false);
    expect(isToolId(123)).toBe(false);

    expect(resolveToolId('memorize')).toBe('memorize');
    expect(resolveToolId('invalid-slug')).toBe('leyaana');
    expect(resolveToolId(undefined)).toBe('leyaana');
  });
});

describe('TOOL_HELP_CONTENT in English', () => {
  it('has the same shape as the Arabic content (same ids, steps, faqs)', async () => {
    // Fresh module registry: a fresh language module set to English, then the content.
    vi.resetModules();
    try {
      (await import('../../../lib/i18n/language')).setCurrentLanguage('en');
      const en = (await import('../help-content')).TOOL_HELP_CONTENT;
      for (const id of TOOL_IDS) {
        const ar = TOOL_HELP_CONTENT[id];
        expect(en[id].title).not.toBe(ar.title);
        expect(en[id].route).toBe(ar.route);
        expect(en[id].steps.map((s) => s.targetKey)).toEqual(ar.steps.map((s) => s.targetKey));
        expect(en[id].faqs.map((f) => f.id)).toEqual(ar.faqs.map((f) => f.id));
        const texts = [
          en[id].title,
          en[id].purpose.male,
          en[id].emptyState.cta,
          ...en[id].steps.map((s) => resolveGenderedText(s.body, 'female')),
          ...en[id].faqs.map((f) => resolveGenderedText(f.answer, 'male')),
        ];
        for (const text of texts) expect(text).not.toMatch(/[ء-ي]/);
      }
    } finally {
      vi.resetModules();
    }
  });
});
