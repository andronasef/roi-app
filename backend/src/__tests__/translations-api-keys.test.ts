import 'reflect-metadata';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { snapshotEnvelopeSchema } from '@roi/shared';
import type Database from 'better-sqlite3';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createAdminTestApp, extractCookieHeader } from './admin-test-helpers';
import { SQLITE_DB } from '../db/drizzle.module';

type Server = Parameters<typeof request>[0];

const CREATE_VERSE = /* GraphQL */ `
  mutation ($input: CreateVerseInput!) {
    createVerse(input: $input) { id version translations { lang text } }
  }
`;
const CREATE_NAME = /* GraphQL */ `
  mutation ($input: CreateNameOfGodInput!) {
    createNameOfGod(input: $input) { id version }
  }
`;
const CREATE_BLESSING = /* GraphQL */ `
  mutation ($input: CreateBlessingInput!) {
    createBlessing(input: $input) { id version }
  }
`;
const SET_TRANSLATION = /* GraphQL */ `
  mutation ($kind: String!, $id: ID!, $lang: String!, $translation: ContentTranslationInput, $expectedVersion: Int) {
    setContentTranslation(kind: $kind, id: $id, lang: $lang, translation: $translation, expectedVersion: $expectedVersion) {
      kind id version
      translations { lang title text textFemale ref verseRef }
    }
  }
`;
const UPSERT_TRANSLATIONS = /* GraphQL */ `
  mutation ($lang: String!, $items: [ContentTranslationItemInput!]!) {
    upsertContentTranslations(lang: $lang, items: $items) { contentVersion updated unchanged }
  }
`;
const MISSING = /* GraphQL */ `
  query ($lang: String!, $kind: String, $limit: Int) {
    adminMissingTranslations(lang: $lang, kind: $kind, limit: $limit) {
      lang total
      items { kind id version title text textFemale ref verseRef missingFields translation { text } }
    }
  }
`;
const ADMIN_VERSES = /* GraphQL */ `
  query { adminVerses { id ref text version translations { lang text ref textFemale } } }
`;
const ADMIN_NAMES = /* GraphQL */ `
  query { adminNamesOfGod { id title version translations { lang title text } } }
`;
const VERSION = /* GraphQL */ `query { adminContentVersion }`;
const AUDIT = /* GraphQL */ `
  query ($action: String) { adminAuditLogs(action: $action) { actorEmail action entityType entityId contentVersion summaryJson } }
`;
const DELTA = /* GraphQL */ `
  query ($sinceVersion: Int!, $lang: String) {
    contentDelta(sinceVersion: $sinceVersion, lang: $lang) {
      contentVersion
      verses { id ref text textFemale version }
      namesOfGod { id title text version }
      blessings { id title verseRef text version }
    }
  }
`;
const DELTA_NO_LANG = /* GraphQL */ `
  query ($sinceVersion: Int!) {
    contentDelta(sinceVersion: $sinceVersion) { contentVersion verses { id ref text textFemale version } }
  }
`;
const CREATE_KEY = /* GraphQL */ `
  mutation ($name: String!) {
    createApiKey(name: $name) { key apiKey { id name keyPrefix createdByEmail createdAt lastUsedAt revokedAt } }
  }
`;
const REVOKE_KEY = /* GraphQL */ `
  mutation ($id: ID!) { revokeApiKey(id: $id) { id revokedAt } }
`;
const LIST_KEYS = /* GraphQL */ `
  query { apiKeys { id name keyPrefix createdByEmail lastUsedAt revokedAt } }
`;

describe('content translations, localized snapshots/deltas and API keys', () => {
  const savedEnv = { ...process.env };
  const tempDirs: string[] = [];

  afterEach(() => {
    process.env = { ...savedEnv };
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  });

  async function boot() {
    const dataDir = mkdtempSync(join(tmpdir(), 'roi-translations-'));
    tempDirs.push(dataDir);
    const ctx = await createAdminTestApp({ dataDir });
    const server = ctx.app.getHttpServer() as Server;
    const login = await request(server)
      .post('/graphql')
      .set('x-roi-admin', '1')
      .send({
        query: 'mutation ($t: String!) { adminLogin(idToken: $t) { email } }',
        variables: { t: 'email:admin1@example.com' },
      })
      .expect(200);
    const cookie = extractCookieHeader(login);

    /** Session-admin GraphQL call (cookie + CSRF header). */
    const admin = async (query: string, variables?: Record<string, unknown>) =>
      (
        await request(server)
          .post('/graphql')
          .set('Cookie', cookie)
          .set('x-roi-admin', '1')
          .send({ query, variables })
          .expect(200)
      ).body as { data?: Record<string, any>; errors?: { message: string; extensions?: { code?: string } }[] };

    /** Unauthenticated public GraphQL call. */
    const pub = async (query: string, variables?: Record<string, unknown>) =>
      (await request(server).post('/graphql').send({ query, variables }).expect(200)).body as {
        data?: Record<string, any>;
        errors?: { message: string }[];
      };

    return { ...ctx, dataDir, server, admin, pub };
  }

  async function seedItems(admin: Awaited<ReturnType<typeof boot>>['admin']) {
    const verse = (
      await admin(CREATE_VERSE, {
        input: { ref: 'يوحنا ٣: ١٦', text: 'لأنه هكذا أحبك يا {الاسم}', textFemale: 'لأنه هكذا أحبكِ يا {الاسم}' },
      })
    ).data!.createVerse;
    const name = (await admin(CREATE_NAME, { input: { title: 'الراعي', text: 'الرب راعيّ' } })).data!
      .createNameOfGod;
    const blessing = (
      await admin(CREATE_BLESSING, { input: { title: 'السلام', verseRef: 'يوحنا ١٤: ٢٧', text: 'سلامي أترك لكم' } })
    ).data!.createBlessing;
    return { verse, name, blessing };
  }

  it('serves Arabic unchanged and localized English snapshots and deltas with per-field fallback', async () => {
    const { app, dataDir, server, admin, pub } = await boot();
    try {
      const { verse, name, blessing } = await seedItems(admin);
      expect(verse.translations).toEqual([]);

      const arabicBefore = (await request(server).get('/snapshots/verses').expect(200)).body;

      // English text only for the verse (no textFemale, no ref) and only text for the name.
      const setVerse = await admin(SET_TRANSLATION, {
        kind: 'verse',
        id: verse.id,
        lang: 'en',
        translation: { text: 'For God so loved you, {الاسم}' },
      });
      expect(setVerse.errors).toBeUndefined();
      await admin(SET_TRANSLATION, {
        kind: 'name_of_god',
        id: name.id,
        lang: 'en',
        translation: { text: 'The Lord is my shepherd' },
      });
      await admin(SET_TRANSLATION, {
        kind: 'blessing',
        id: blessing.id,
        lang: 'en',
        translation: { title: 'Peace', text: 'Peace I leave with you', verseRef: 'John 14:27' },
      });

      // Arabic snapshot: same items and Arabic text (versions moved because the items changed).
      const arabic = snapshotEnvelopeSchema.parse(
        (await request(server).get('/snapshots/verses').expect(200)).body,
      );
      expect(arabic.items.map((i) => i.text)).toEqual(arabicBefore.items.map((i: { text: string }) => i.text));
      expect(arabic.items[0]).toMatchObject({ ref: 'يوحنا ٣: ١٦', textFemale: 'لأنه هكذا أحبكِ يا {الاسم}' });
      expect(arabic.items[0]).not.toHaveProperty('translations');

      const enRes = await request(server).get('/snapshots/verses?lang=en').expect(200);
      expect(enRes.headers['content-language']).toBe('en');
      expect(enRes.headers.etag).not.toBe(
        (await request(server).get('/snapshots/verses').expect(200)).headers.etag,
      );
      const en = snapshotEnvelopeSchema.parse(enRes.body);
      expect(en.type).toBe('verses');
      expect(en.contentVersion).toBe(arabic.contentVersion);
      // Translated text; untranslated ref falls back to Arabic; textFemale dropped instead of mixing languages.
      expect(en.items[0]).toMatchObject({
        id: verse.id,
        text: 'For God so loved you, {الاسم}',
        ref: 'يوحنا ٣: ١٦',
        textFemale: null,
      });

      const enNames = snapshotEnvelopeSchema.parse(
        (await request(server).get('/snapshots/names_of_god?lang=en').expect(200)).body,
      );
      expect(enNames.items[0]).toMatchObject({ title: 'الراعي', text: 'The Lord is my shepherd' });
      const enBlessings = snapshotEnvelopeSchema.parse(
        (await request(server).get('/snapshots/blessings?lang=EN-us').expect(200)).body,
      );
      expect(enBlessings.items[0]).toMatchObject({ title: 'Peace', verseRef: 'John 14:27' });

      // Unknown language -> Arabic.
      const fr = (await request(server).get('/snapshots/verses?lang=fr').expect(200)).body;
      expect(fr.items[0].text).toBe('لأنه هكذا أحبك يا {الاسم}');

      expect(existsSync(join(dataDir, 'snapshots', 'verses.json.gz'))).toBe(true);
      expect(existsSync(join(dataDir, 'snapshots', 'verses.en.json.gz'))).toBe(true);
      expect(existsSync(join(dataDir, 'snapshots', 'blessings.en.json.gz'))).toBe(true);

      // Deltas: no lang = Arabic exactly as before; lang=en localized; unknown = Arabic.
      const arDelta = await pub(DELTA_NO_LANG, { sinceVersion: 0 });
      expect(arDelta.errors).toBeUndefined();
      expect(arDelta.data!.contentDelta.verses[0]).toMatchObject({
        text: 'لأنه هكذا أحبك يا {الاسم}',
        textFemale: 'لأنه هكذا أحبكِ يا {الاسم}',
      });
      const enDelta = (await pub(DELTA, { sinceVersion: 0, lang: 'en' })).data!.contentDelta;
      expect(enDelta.verses[0]).toMatchObject({ text: 'For God so loved you, {الاسم}', textFemale: null });
      expect(enDelta.namesOfGod[0]).toMatchObject({ title: 'الراعي', text: 'The Lord is my shepherd' });
      expect(enDelta.blessings[0]).toMatchObject({ title: 'Peace', text: 'Peace I leave with you' });
      const xxDelta = (await pub(DELTA, { sinceVersion: 0, lang: 'xx' })).data!.contentDelta;
      expect(xxDelta.blessings[0].title).toBe('السلام');
      expect(xxDelta).toEqual((await pub(DELTA, { sinceVersion: 0, lang: null })).data!.contentDelta);
    } finally {
      await app.close();
    }
  });

  it('validates translations, bumps versions, audits, merges bulk upserts and lists missing translations', async () => {
    const { app, admin, pub } = await boot();
    try {
      const { verse, name, blessing } = await seedItems(admin);
      const versionBefore = (await admin(VERSION)).data!.adminContentVersion as number;

      const expectError = async (variables: Record<string, unknown>, pattern: RegExp, query = SET_TRANSLATION) => {
        const res = await admin(query, variables);
        expect(res.errors?.[0]?.message).toMatch(pattern);
        expect(res.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
      };
      const base = { kind: 'verse', id: verse.id };
      await expectError({ ...base, lang: 'ar', translation: { text: 'x' } }, /TRANSLATION_LANGUAGE_IS_BASE/);
      await expectError({ ...base, lang: 'fr', translation: { text: 'x' } }, /UNSUPPORTED_LANGUAGE/);
      await expectError({ ...base, lang: 'en', translation: { text: 'Hello {name}' } }, /^text: .*\{الاسم\}/);
      await expectError(
        { ...base, lang: 'en', translation: { text: 'see https://evil.example' } },
        /^text: /,
      );
      await expectError({ ...base, lang: 'en', translation: { textFemale: 'only female' } }, /textFemale: requires text/);
      await expectError(
        { kind: 'name_of_god', id: name.id, lang: 'en', translation: { text: 'ok', ref: 'John 1:1' } },
        /^ref: not a field of name_of_god/,
      );
      await expectError(
        { ...base, lang: 'en', translation: { text: 'ok', ref: 'x'.repeat(201) } },
        /^ref: /,
      );
      // Nothing was written by the rejected calls.
      expect((await admin(VERSION)).data!.adminContentVersion).toBe(versionBefore);

      // Valid single set: item version + contentVersion bump, audit row, version conflict check.
      const stale = await admin(SET_TRANSLATION, {
        ...base,
        lang: 'en',
        translation: { text: 'x' },
        expectedVersion: verse.version - 1,
      });
      expect(stale.errors?.[0]?.message).toBe('CONTENT_VERSION_CONFLICT');

      const set = (
        await admin(SET_TRANSLATION, {
          ...base,
          lang: 'en',
          translation: { text: 'For God so loved you', textFemale: '  ', ref: ' John 3:16 ' },
          expectedVersion: verse.version,
        })
      ).data!.setContentTranslation;
      expect(set.version).toBe(versionBefore + 1);
      expect(set.translations).toEqual([
        { lang: 'en', title: null, text: 'For God so loved you', textFemale: null, ref: 'John 3:16', verseRef: null },
      ]);
      expect((await admin(VERSION)).data!.adminContentVersion).toBe(versionBefore + 1);
      const delta = (await pub(DELTA, { sinceVersion: versionBefore, lang: 'en' })).data!.contentDelta;
      expect(delta.verses).toHaveLength(1);
      expect(delta.verses[0]).toMatchObject({ ref: 'John 3:16', version: versionBefore + 1 });

      const audit = (await admin(AUDIT, { action: 'set_translation' })).data!.adminAuditLogs;
      expect(audit[0]).toMatchObject({ actorEmail: 'admin1@example.com', entityType: 'verse', entityId: verse.id });
      expect(JSON.parse(audit[0].summaryJson)).toMatchObject({ lang: 'en', before: null, after: { text: 'For God so loved you' } });

      // Admin list exposes translations.
      const listed = (await admin(ADMIN_VERSES)).data!.adminVerses[0];
      expect(listed.translations).toEqual([{ lang: 'en', text: 'For God so loved you', ref: 'John 3:16', textFemale: null }]);

      // Missing: name (all), blessing (all). The verse is complete: English doesn't require
      // textFemale (LANGUAGE_META.en.femaleTextRequired = false) even though Arabic has one.
      const missing = (await admin(MISSING, { lang: 'en' })).data!.adminMissingTranslations;
      expect(missing.total).toBe(2);
      expect(missing.items.map((i: { kind: string; missingFields: string[] }) => [i.kind, i.missingFields])).toEqual([
        ['name_of_god', ['title', 'text']],
        ['blessing', ['title', 'text', 'verseRef']],
      ]);
      expect(missing.items[0]).toMatchObject({ id: name.id, title: 'الراعي', text: 'الرب راعيّ', translation: null });
      const onlyBlessings = (await admin(MISSING, { lang: 'en', kind: 'blessing' })).data!.adminMissingTranslations;
      expect(onlyBlessings.items.map((i: { id: string }) => i.id)).toEqual([blessing.id]);
      await expectError({ lang: 'ar' }, /TRANSLATION_LANGUAGE_IS_BASE/, MISSING);

      // Bulk: invalid item rejects the whole batch with its index.
      const vBeforeBulk = (await admin(VERSION)).data!.adminContentVersion as number;
      await expectError(
        {
          lang: 'en',
          items: [
            { kind: 'name_of_god', id: name.id, title: 'The Shepherd', text: 'ok' },
            { kind: 'blessing', id: blessing.id, text: '<b>bad</b>' },
          ],
        },
        /^items\[1\]\.text: /,
        UPSERT_TRANSLATIONS,
      );
      const unknown = await admin(UPSERT_TRANSLATIONS, {
        lang: 'en',
        items: [{ kind: 'blessing', id: 'does-not-exist', text: 'x' }],
      });
      expect(unknown.errors?.[0]?.message).toMatch(/CONTENT_ITEM_NOT_FOUND: items\[0\]/);
      expect((await admin(VERSION)).data!.adminContentVersion).toBe(vBeforeBulk);

      // Bulk upsert: merge (omitted verse fields kept), one version bump for all changed items.
      const bulk = (
        await admin(UPSERT_TRANSLATIONS, {
          lang: 'en',
          items: [
            { kind: 'verse', id: verse.id, textFemale: 'For God so loved you (f)' },
            { kind: 'name_of_god', id: name.id, title: 'The Shepherd', text: 'The Lord is my shepherd' },
            { kind: 'blessing', id: blessing.id, title: 'Peace', text: 'Peace I leave', verseRef: 'John 14:27' },
          ],
        })
      ).data!.upsertContentTranslations;
      expect(bulk).toEqual({ contentVersion: vBeforeBulk + 1, updated: 3, unchanged: 0 });
      const mergedVerse = (await admin(ADMIN_VERSES)).data!.adminVerses[0];
      expect(mergedVerse.version).toBe(vBeforeBulk + 1);
      expect(mergedVerse.translations[0]).toEqual({
        lang: 'en',
        text: 'For God so loved you',
        ref: 'John 3:16',
        textFemale: 'For God so loved you (f)',
      });
      const bulkAudit = (await admin(AUDIT, { action: 'upsert_translations' })).data!.adminAuditLogs;
      expect(bulkAudit).toHaveLength(1);
      expect(bulkAudit[0]).toMatchObject({ entityType: 'translations', entityId: 'en', contentVersion: vBeforeBulk + 1 });
      expect((await admin(MISSING, { lang: 'en' })).data!.adminMissingTranslations.total).toBe(0);

      // Re-sending the same content is a no-op (no bump); null clears one field.
      const noop = (
        await admin(UPSERT_TRANSLATIONS, {
          lang: 'en',
          items: [{ kind: 'name_of_god', id: name.id, text: 'The Lord is my shepherd' }],
        })
      ).data!.upsertContentTranslations;
      expect(noop).toEqual({ contentVersion: vBeforeBulk + 1, updated: 0, unchanged: 1 });
      await admin(UPSERT_TRANSLATIONS, {
        lang: 'en',
        items: [{ kind: 'name_of_god', id: name.id, title: null }],
      });
      const nameTr = (await admin(ADMIN_NAMES)).data!.adminNamesOfGod[0].translations;
      expect(nameTr).toEqual([{ lang: 'en', title: null, text: 'The Lord is my shepherd' }]);

      // setContentTranslation with null clears the language entirely.
      const cleared = (
        await admin(SET_TRANSLATION, { kind: 'name_of_god', id: name.id, lang: 'en', translation: null })
      ).data!.setContentTranslation;
      expect(cleared.translations).toEqual([]);
      const enNames = (await pub(DELTA, { sinceVersion: 0, lang: 'en' })).data!.contentDelta.namesOfGod;
      expect(enNames[0]).toMatchObject({ title: 'الراعي', text: 'الرب راعيّ' });
      expect((await admin(AUDIT, { action: 'clear_translation' })).data!.adminAuditLogs).toHaveLength(1);
    } finally {
      await app.close();
    }
  });

  it('authenticates API keys (X-Api-Key or Bearer), audits as api-key:<name>, rejects wrong/revoked keys, and keeps key management session-only', async () => {
    const { app, server, admin } = await boot();
    try {
      const created = (await admin(CREATE_KEY, { name: 'translator' })).data!.createApiKey;
      const key: string = created.key;
      expect(key).toMatch(/^roi_[A-Za-z0-9_-]{43,}$/);
      expect(created.apiKey).toMatchObject({
        name: 'translator',
        createdByEmail: 'admin1@example.com',
        lastUsedAt: null,
        revokedAt: null,
      });
      expect(key.startsWith(created.apiKey.keyPrefix)).toBe(true);
      expect(created.apiKey.keyPrefix.length).toBeLessThan(key.length);

      const withKey = (headers: Record<string, string>) => async (query: string, variables?: Record<string, unknown>) => {
        let req = request(server).post('/graphql');
        for (const [h, v] of Object.entries(headers)) req = req.set(h, v);
        return (await req.send({ query, variables }).expect(200)).body as {
          data?: Record<string, any>;
          errors?: { message: string; extensions?: { code?: string } }[];
        };
      };
      const viaHeader = withKey({ 'X-Api-Key': key });
      const viaBearer = withKey({ Authorization: `Bearer ${key}` });

      // Content write with the key (no cookie, no CSRF header); audit actor is the key name.
      const createdVerse = await viaHeader(CREATE_VERSE, { input: { ref: 'مزمور ٢٣: ١', text: 'الرب راعيّ' } });
      expect(createdVerse.errors).toBeUndefined();
      const verseId = createdVerse.data!.createVerse.id;
      const bulk = await viaBearer(UPSERT_TRANSLATIONS, {
        lang: 'en',
        items: [{ kind: 'verse', id: verseId, text: 'The Lord is my shepherd', ref: 'Psalm 23:1' }],
      });
      expect(bulk.errors).toBeUndefined();
      expect((await viaBearer(MISSING, { lang: 'en' })).data!.adminMissingTranslations.total).toBe(0);
      const audit = (await admin(AUDIT)).data!.adminAuditLogs as { actorEmail: string; action: string }[];
      expect(audit.find((a) => a.action === 'create_verse')?.actorEmail).toBe('api-key:translator');
      expect(audit.find((a) => a.action === 'upsert_translations')?.actorEmail).toBe('api-key:translator');
      expect(audit.find((a) => a.action === 'create_api_key')?.actorEmail).toBe('admin1@example.com');

      // Key holders cannot manage keys.
      for (const [query, variables] of [
        [LIST_KEYS, undefined],
        [CREATE_KEY, { name: 'escalate' }],
        [REVOKE_KEY, { id: created.apiKey.id }],
      ] as const) {
        const res = await viaHeader(query, variables);
        expect(res.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
        expect(res.errors?.[0]?.message).toBe('ADMIN_SESSION_REQUIRED_FOR_API_KEYS');
      }

      // Session admins can list (no plaintext or hash exposed) and see last use.
      const listed = (await admin(LIST_KEYS)).data!.apiKeys;
      expect(listed).toHaveLength(1);
      expect(listed[0].lastUsedAt).toEqual(expect.any(Number));
      expect(JSON.stringify(listed)).not.toContain(key);

      // Wrong / malformed keys.
      const wrongKey = `${key.slice(0, -4)}AAAA` === key ? `${key.slice(0, -4)}BBBB` : `${key.slice(0, -4)}AAAA`;
      for (const bad of [wrongKey, 'roi_short', 'not-a-key']) {
        const res = await withKey({ 'X-Api-Key': bad })(VERSION);
        expect(res.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
        expect(res.errors?.[0]?.message).toBe('API_KEY_INVALID');
      }
      // A non-roi Bearer token (e.g. a Google ID token) is not treated as a key: falls back to session rules.
      const otherBearer = await withKey({ Authorization: 'Bearer eyJhbGciOi.fake.token' })(VERSION);
      expect(otherBearer.errors?.[0]?.message).toBe('CSRF_HEADER_REQUIRED');

      // Creator removed from ADMIN_EMAILS -> the key stops working.
      const sqlite = app.get<Database.Database>(SQLITE_DB);
      const setOwner = sqlite.prepare('UPDATE admin_api_keys SET created_by_email = ? WHERE id = ?');
      setOwner.run('gone@example.com', created.apiKey.id);
      const removedOwner = await viaHeader(VERSION);
      expect(removedOwner.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
      expect(removedOwner.errors?.[0]?.message).toBe('API_KEY_OWNER_NOT_ALLOWLISTED');
      setOwner.run('admin1@example.com', created.apiKey.id);

      // Revoke -> rejected afterwards.
      const revoked = (await admin(REVOKE_KEY, { id: created.apiKey.id })).data!.revokeApiKey;
      expect(revoked.revokedAt).toEqual(expect.any(Number));
      const afterRevoke = await viaHeader(VERSION);
      expect(afterRevoke.errors?.[0]?.extensions?.code).toBe('UNAUTHENTICATED');
      expect(afterRevoke.errors?.[0]?.message).toBe('API_KEY_REVOKED');
      expect((await admin(AUDIT, { action: 'revoke_api_key' })).data!.adminAuditLogs).toHaveLength(1);

      // Validation of the key name.
      const emptyName = await admin(CREATE_KEY, { name: '   ' });
      expect(emptyName.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    } finally {
      await app.close();
    }
  });
});
