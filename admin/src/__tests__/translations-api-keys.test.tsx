import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ADMIN_DICTIONARY, localizeValidationMessage } from '@/lib/i18n';
import { translationStatus } from '@/lib/translations';
import { ApiKeysPage } from '@/pages/ApiKeysPage';
import { CatalogPage, ItemEditorRoute } from '@/pages/CatalogPage';
import { mockGraphQL, ok, renderAt, stubProseMirrorLayout } from './graphql-mock';

beforeAll(stubProseMirrorLayout);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const base = { textFemale: null, version: 4, updatedAt: 1_700_000_000_000, deletedAt: null };
const TRANSLATED = {
  ...base,
  id: 'v1',
  ref: 'يوحنا ٣: ١٦',
  text: 'لأنه هكذا أحب الله العالم',
  translations: [{ lang: 'en', title: null, text: 'For God so loved the world', textFemale: null, ref: 'John 3:16', verseRef: null }],
};
const UNTRANSLATED = { ...base, id: 'v2', ref: 'مزمور ٢٣: ١', text: 'الرب راعيّ', translations: [] };
const PARTIAL = {
  ...base,
  id: 'v3',
  ref: 'متى ٥: ٩',
  text: 'طوبى لصانعي السلام',
  translations: [{ lang: 'en', title: null, text: 'Blessed are the peacemakers', textFemale: null, ref: null, verseRef: null }],
};

describe('translation helpers', () => {
  it('computes missing / partial / complete like the backend', () => {
    expect(translationStatus('verse', { ref: 'x', text: 'y' }, undefined)).toBe('missing');
    expect(translationStatus('verse', { ref: 'x', text: 'y' }, { lang: 'en', text: 'Y' })).toBe('partial');
    expect(translationStatus('verse', { ref: 'x', text: 'y' }, { lang: 'en', text: 'Y', ref: 'X' })).toBe('complete');
    // English doesn't require a female form even when Arabic has one.
    expect(translationStatus('verse', { ref: 'x', text: 'y', textFemale: 'z' }, { lang: 'en', text: 'Y', ref: 'X' })).toBe('complete');
    expect(translationStatus('blessing', { title: 't', text: 'y', verseRef: null }, { lang: 'en', title: 'T', text: 'Y' })).toBe(
      'complete',
    );
  });

  it('localizes the shared Arabic validation messages into the UI language', () => {
    const en = ADMIN_DICTIONARY.en;
    expect(localizeValidationMessage('النص لا يمكن أن يكون فارغاً', en)).toBe(en.errors.emptyText);
    expect(localizeValidationMessage('الروابط والصور وأكواد HTML غير مسموح بها في النص', en)).toBe(en.errors.noLinksOrHtml);
    expect(localizeValidationMessage('CONTENT_VERSION_CONFLICT', en)).toBe('CONTENT_VERSION_CONFLICT');
  });
});

describe('CatalogPage translation indicators', () => {
  it('flags missing and partial English translations and filters to them', async () => {
    mockGraphQL({ adminVerses: () => ok({ adminVerses: [TRANSLATED, UNTRANSLATED, PARTIAL] }) });
    renderAt(<CatalogPage kind="verse" />, '/verses');
    await waitFor(() => expect(screen.getAllByTestId('catalog-row')).toHaveLength(3));

    expect(screen.getAllByTestId('translation-missing-en')).toHaveLength(1);
    expect(screen.getByTestId('translation-missing-en').textContent).toBe('Missing English');
    expect(screen.getAllByTestId('translation-partial-en')).toHaveLength(1);

    fireEvent.click(screen.getByRole('switch', { name: 'Missing English only' }));
    expect(screen.getAllByTestId('catalog-row')).toHaveLength(2);
    expect(screen.queryByText('يوحنا ٣: ١٦')).toBeNull();
  });

  it('shows the Arabic badge text in the Arabic UI', async () => {
    mockGraphQL({ adminVerses: () => ok({ adminVerses: [UNTRANSLATED] }) });
    renderAt(<CatalogPage kind="verse" />, '/verses', '*', 'ar');
    expect((await screen.findByTestId('translation-missing-en')).textContent).toBe('الترجمة الإنجليزية ناقصة');
  });
});

describe('ItemEditorRoute English section', () => {
  it('edits the English translation (LTR) through setContentTranslation with the loaded version', async () => {
    const requests = mockGraphQL({
      adminVerses: () => ok({ adminVerses: [PARTIAL] }),
      setContentTranslation: () => ok({ setContentTranslation: { id: 'v3', version: 9 } }),
      updateVerse: () => ok({ updateVerse: { id: 'v3' } }),
    });
    renderAt(<ItemEditorRoute kind="verse" />, '/verses/v3', '/verses/:id');

    const section = await screen.findByTestId('translation-en');
    expect(within(section).getByText('English translation')).toBeTruthy();
    const refInput = within(section).getByLabelText('Reference (English)') as HTMLInputElement;
    expect(refInput.getAttribute('dir')).toBe('ltr');
    expect(within(section).getByRole('textbox', { name: 'Text (English)' }).getAttribute('dir')).toBe('ltr');

    fireEvent.change(refInput, { target: { value: 'Matthew 5:9' } });
    fireEvent.click(within(section).getByRole('button', { name: 'Save English translation' }));
    await waitFor(() => expect(requests.some((r) => r.query.includes('setContentTranslation'))).toBe(true));
    const save = requests.find((r) => r.query.includes('setContentTranslation'))!;
    expect(save.variables).toEqual({
      kind: 'verse',
      id: 'v3',
      lang: 'en',
      translation: { ref: 'Matthew 5:9', text: 'Blessed are the peacemakers', textFemale: null },
      expectedVersion: 4,
    });

    // The Arabic save that follows is based on the version the translation save produced.
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(requests.some((r) => r.query.includes('updateVerse'))).toBe(true));
    expect(requests.find((r) => r.query.includes('updateVerse'))!.variables?.expectedVersion).toBe(9);
  });

  it('clears a translation only after confirmation', async () => {
    const requests = mockGraphQL({
      adminVerses: () => ok({ adminVerses: [TRANSLATED] }),
      setContentTranslation: () => ok({ setContentTranslation: { id: 'v1', version: 5 } }),
    });
    renderAt(<ItemEditorRoute kind="verse" />, '/verses/v1', '/verses/:id');
    const section = await screen.findByTestId('translation-en');
    fireEvent.click(within(section).getByRole('button', { name: 'Clear English translation' }));
    expect(requests.some((r) => r.query.includes('setContentTranslation'))).toBe(false);
    fireEvent.click(within(screen.getByRole('alertdialog')).getByText('Confirm Clear Translation'));
    await waitFor(() =>
      expect(requests.find((r) => r.query.includes('setContentTranslation'))?.variables).toMatchObject({
        lang: 'en',
        translation: null,
      }),
    );
  });

  it('asks to save the Arabic item first on the create screen', async () => {
    mockGraphQL({ adminVerses: () => ok({ adminVerses: [] }) });
    renderAt(<ItemEditorRoute kind="verse" />, '/verses/new', '/verses/new');
    expect(await screen.findByText('Save the Arabic item first, then add its translations.')).toBeTruthy();
    expect(screen.queryByTestId('translation-en')).toBeNull();
  });
});

describe('ApiKeysPage', () => {
  const KEY = {
    id: 'k1', name: 'translator', keyPrefix: 'roi_abcd1234', createdByEmail: 'admin@example.com',
    createdAt: 1_700_000_000_000, lastUsedAt: null, revokedAt: null,
  };

  it('creates a key and shows the plaintext once with a copy button and warning', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    let listed: (typeof KEY)[] = [];
    const requests = mockGraphQL({
      createApiKey: () => {
        listed = [KEY];
        return ok({ createApiKey: { key: 'roi_abcd1234SECRETSECRETSECRETSECRETSECRET123', apiKey: KEY } });
      },
      apiKeys: () => ok({ apiKeys: listed }),
    });
    renderAt(<ApiKeysPage />, '/api-keys');
    await screen.findByText('No API keys yet');

    fireEvent.change(screen.getByLabelText('Key name'), { target: { value: ' translator ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Key' }));
    const shown = await screen.findByTestId('api-key-plaintext');
    expect(shown.textContent).toBe('roi_abcd1234SECRETSECRETSECRETSECRETSECRET123');
    expect(screen.getByText(/you won't see it again/)).toBeTruthy();
    expect(requests.find((r) => r.query.includes('createApiKey'))?.variables).toEqual({ name: 'translator' });

    fireEvent.click(screen.getByRole('button', { name: 'Copy Key' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('roi_abcd1234SECRETSECRETSECRETSECRETSECRET123'));

    await waitFor(() => expect(screen.getAllByTestId('api-key-row')).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: "Done, I've copied it" }));
    expect(screen.queryByTestId('api-key-plaintext')).toBeNull();
    expect(screen.getByTestId('api-key-row').textContent).toContain('Never');
  });

  it('revokes a key only after confirmation', async () => {
    const requests = mockGraphQL({
      revokeApiKey: () => ok({ revokeApiKey: { id: 'k1', revokedAt: 1 } }),
      apiKeys: () => ok({ apiKeys: [KEY, { ...KEY, id: 'k2', name: 'old', revokedAt: 1_700_000_500_000 }] }),
    });
    renderAt(<ApiKeysPage />, '/api-keys');
    await waitFor(() => expect(screen.getAllByTestId('api-key-row')).toHaveLength(2));
    expect(screen.getAllByRole('button', { name: 'Revoke Key' })).toHaveLength(1);
    expect(screen.getByText(/Revoked ·/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Revoke Key' }));
    expect(requests.some((r) => r.query.includes('revokeApiKey'))).toBe(false);
    fireEvent.click(within(screen.getByRole('alertdialog')).getByText('Confirm Revoke'));
    await waitFor(() =>
      expect(requests.find((r) => r.query.includes('revokeApiKey'))?.variables).toEqual({ id: 'k1' }),
    );
  });
});
