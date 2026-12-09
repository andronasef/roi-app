import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type ContentKind,
  type ContentTranslation,
  type ContentTranslations,
  parseContentTranslations,
  TRANSLATION_LANGUAGES,
  uuidv7,
} from '@roi/shared';
import { eq, isNotNull, isNull } from 'drizzle-orm';
import { ContentService } from '../content/content.service';
import { compareContentOrder, parseTagsJson } from '../content/snapshot-builder';
import {
  compactTranslation,
  missingTranslationFields,
  sameTranslation,
  serializeTranslations,
  TRANSLATION_FIELDS,
  type TranslationFieldsInput,
  type TranslationLanguage,
  validateTranslationFields,
  withTranslation,
} from '../content/translations';
import type { BackendDatabase } from '../db/client';
import { DRIZZLE_DB } from '../db/drizzle.module';
import { blessings, namesOfGod, verses } from '../db/schema';
import type {
  AdminBlessingDto as BlessingDto,
  AdminNameOfGodDto as NameOfGodDto,
  AdminVerseDto as VerseDto,
  ContentTranslationDto,
  MissingTranslationDto,
  MissingTranslationsPageDto,
  TranslatedItemDto,
  UpsertTranslationsResultDto,
} from './admin-content.dto';

export type ContentStatusFilter = 'active' | 'deleted' | 'all';

export interface CreateVersePayload {
  readonly ref: string;
  readonly text: string;
  readonly textFemale?: string | null;
}

export interface CreateNameOfGodPayload {
  readonly title: string;
  readonly text: string;
}

export interface CreateBlessingPayload {
  readonly title: string;
  readonly verseRef?: string | null;
  readonly text: string;
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value == null) {
    return null;
  }
  return value.trim().length === 0 ? null : value;
}

function normalizeOptionalVerseRef(value: string | null | undefined): string | null {
  if (value == null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** Editable fields recorded as audit before/after (text fields are already length-capped by the shared schema). */
function auditSnapshot(row: {
  ref?: string;
  title?: string;
  verseRef?: string | null;
  text: string;
  textFemale?: string | null;
}): Record<string, unknown> {
  return {
    ref: row.ref,
    title: row.title,
    verseRef: row.verseRef,
    text: row.text,
    textFemale: row.textFemale ?? null,
  };
}

/** Edits need a live row and, when the client supplied one, a matching version (WR-05). */
function assertEditable(
  existing: { version: number; deletedAt: number | null },
  expectedVersion: number | null | undefined,
): void {
  if (existing.deletedAt !== null) {
    throw new ConflictException('CONTENT_ALREADY_DELETED');
  }
  if (expectedVersion != null && existing.version !== expectedVersion) {
    throw new ConflictException('CONTENT_VERSION_CONFLICT');
  }
}

/** Stored translations as a GraphQL-friendly list, one entry per translated language. */
export function toTranslationDtos(translationsJson: string | null): ContentTranslationDto[] {
  const map = parseContentTranslations(translationsJson);
  return TRANSLATION_LANGUAGES.filter((lang) => map[lang]).map((lang) => toTranslationDto(lang, map[lang]));
}

function toTranslationDto(lang: string, tr: ContentTranslation | undefined): ContentTranslationDto {
  return {
    lang,
    title: tr?.title ?? null,
    text: tr?.text ?? null,
    textFemale: tr?.textFemale ?? null,
    ref: tr?.ref ?? null,
    verseRef: tr?.verseRef ?? null,
  };
}

function mapVerseRow(row: typeof verses.$inferSelect): VerseDto {
  return {
    id: row.id,
    ref: row.ref,
    text: row.text,
    textFemale: row.textFemale,
    version: row.version,
    sortOrder: row.sortOrder,
    tags: parseTagsJson(row.tagsJson),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    translations: toTranslationDtos(row.translationsJson),
  };
}

function mapNameOfGodRow(row: typeof namesOfGod.$inferSelect): NameOfGodDto {
  return {
    id: row.id,
    title: row.title,
    text: row.text,
    version: row.version,
    sortOrder: row.sortOrder,
    tags: parseTagsJson(row.tagsJson),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    translations: toTranslationDtos(row.translationsJson),
  };
}

function mapBlessingRow(row: typeof blessings.$inferSelect): BlessingDto {
  return {
    id: row.id,
    title: row.title,
    verseRef: row.verseRef,
    text: row.text,
    version: row.version,
    sortOrder: row.sortOrder,
    tags: parseTagsJson(row.tagsJson),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
    translations: toTranslationDtos(row.translationsJson),
  };
}

function statusCondition(
  deletedAtCol: typeof verses.deletedAt | typeof namesOfGod.deletedAt | typeof blessings.deletedAt,
  status: ContentStatusFilter,
) {
  if (status === 'active') {
    return isNull(deletedAtCol);
  }
  if (status === 'deleted') {
    return isNotNull(deletedAtCol);
  }
  return undefined;
}

interface ContentDeleteAccessor {
  readonly findById: (
    db: BackendDatabase,
    id: string,
  ) => { deletedAt: number | null } | undefined;
  readonly setDeletedAt: (
    db: BackendDatabase,
    id: string,
    deletedAt: number | null,
    updatedAt: number,
    version: number,
  ) => void;
}

const CONTENT_DELETE_ACCESSORS: Record<ContentKind, ContentDeleteAccessor> = {
  verse: {
    findById: (db, id) =>
      db.select({ deletedAt: verses.deletedAt }).from(verses).where(eq(verses.id, id)).get(),
    setDeletedAt: (db, id, deletedAt, updatedAt, version) => {
      db.update(verses).set({ deletedAt, updatedAt, version }).where(eq(verses.id, id)).run();
    },
  },
  name_of_god: {
    findById: (db, id) =>
      db
        .select({ deletedAt: namesOfGod.deletedAt })
        .from(namesOfGod)
        .where(eq(namesOfGod.id, id))
        .get(),
    setDeletedAt: (db, id, deletedAt, updatedAt, version) => {
      db.update(namesOfGod).set({ deletedAt, updatedAt, version }).where(eq(namesOfGod.id, id)).run();
    },
  },
  blessing: {
    findById: (db, id) =>
      db
        .select({ deletedAt: blessings.deletedAt })
        .from(blessings)
        .where(eq(blessings.id, id))
        .get(),
    setDeletedAt: (db, id, deletedAt, updatedAt, version) => {
      db.update(blessings).set({ deletedAt, updatedAt, version }).where(eq(blessings.id, id)).run();
    },
  },
};

/** Everything the translation paths need from a row of any kind. */
interface TranslatableRow {
  readonly id: string;
  readonly version: number;
  readonly deletedAt: number | null;
  readonly translationsJson: string | null;
  readonly createdAt: number;
  readonly sortOrder: number | null;
  readonly title?: string | null;
  readonly text: string;
  readonly textFemale?: string | null;
  readonly ref?: string | null;
  readonly verseRef?: string | null;
}

interface ContentTranslationAccessor {
  readonly findById: (db: BackendDatabase, id: string) => TranslatableRow | undefined;
  readonly listActive: (db: BackendDatabase) => TranslatableRow[];
  readonly setTranslations: (
    db: BackendDatabase,
    id: string,
    translationsJson: string | null,
    updatedAt: number,
    version: number,
  ) => void;
}

const CONTENT_TRANSLATION_ACCESSORS: Record<ContentKind, ContentTranslationAccessor> = {
  verse: {
    findById: (db, id) => db.select().from(verses).where(eq(verses.id, id)).get(),
    listActive: (db) => db.select().from(verses).where(isNull(verses.deletedAt)).all(),
    setTranslations: (db, id, translationsJson, updatedAt, version) => {
      db.update(verses).set({ translationsJson, updatedAt, version }).where(eq(verses.id, id)).run();
    },
  },
  name_of_god: {
    findById: (db, id) => db.select().from(namesOfGod).where(eq(namesOfGod.id, id)).get(),
    listActive: (db) => db.select().from(namesOfGod).where(isNull(namesOfGod.deletedAt)).all(),
    setTranslations: (db, id, translationsJson, updatedAt, version) => {
      db.update(namesOfGod)
        .set({ translationsJson, updatedAt, version })
        .where(eq(namesOfGod.id, id))
        .run();
    },
  },
  blessing: {
    findById: (db, id) => db.select().from(blessings).where(eq(blessings.id, id)).get(),
    listActive: (db) => db.select().from(blessings).where(isNull(blessings.deletedAt)).all(),
    setTranslations: (db, id, translationsJson, updatedAt, version) => {
      db.update(blessings)
        .set({ translationsJson, updatedAt, version })
        .where(eq(blessings.id, id))
        .run();
    },
  },
};

const CONTENT_KIND_ORDER: readonly ContentKind[] = ['verse', 'name_of_god', 'blessing'];

/** One validated item of a bulk upsert. */
export interface TranslationUpsertItem {
  readonly kind: ContentKind;
  readonly id: string;
  /** Validated fields; absent keys keep the stored translation, `null` clears the field. */
  readonly fields: TranslationFieldsInput;
}

interface PlannedTranslationChange {
  readonly kind: ContentKind;
  readonly id: string;
  readonly nextJson: string | null;
}

function findTranslatableOrThrow(
  db: BackendDatabase,
  kind: ContentKind,
  id: string,
  label = '',
): TranslatableRow {
  const row = CONTENT_TRANSLATION_ACCESSORS[kind].findById(db, id);
  if (!row) {
    throw new NotFoundException(`CONTENT_ITEM_NOT_FOUND${label}`);
  }
  if (row.deletedAt !== null) {
    throw new ConflictException(`CONTENT_ALREADY_DELETED${label}`);
  }
  return row;
}

/** Merge each item's fields over its stored translation; only items that actually change are returned. */
function planTranslationUpsert(
  db: BackendDatabase,
  lang: TranslationLanguage,
  items: readonly TranslationUpsertItem[],
): PlannedTranslationChange[] {
  const changes: PlannedTranslationChange[] = [];
  items.forEach((item, index) => {
    const label = `: items[${index}] (${item.kind} ${item.id})`;
    const row = findTranslatableOrThrow(db, item.kind, item.id, label);
    const map = parseContentTranslations(row.translationsJson);
    const current = map[lang] ?? null;
    const merged: TranslationFieldsInput = {};
    for (const field of TRANSLATION_FIELDS) {
      merged[field] = field in item.fields ? item.fields[field] : current?.[field];
    }
    let next: ContentTranslation | null;
    try {
      next = compactTranslation(item.kind, merged);
    } catch (error) {
      throw new BadRequestException(
        `items[${index}].${error instanceof Error ? error.message : 'invalid translation'}`,
      );
    }
    if (!sameTranslation(current, next)) {
      changes.push({
        kind: item.kind,
        id: item.id,
        nextJson: serializeTranslations(withTranslation(map, lang, next)),
      });
    }
  });
  return changes;
}

/**
 * Transactional admin catalog CRUD, soft-delete, and restore service.
 * Delegates every public write to `ContentService.applyContentMutation()` (ADM-02, BE-05).
 */
@Injectable()
export class AdminContentService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: BackendDatabase,
    private readonly contentService: ContentService,
  ) {}

  getContentVersion(): number {
    return this.contentService.getCurrentVersion();
  }

  listVerses(status: ContentStatusFilter = 'active'): VerseDto[] {
    const cond = statusCondition(verses.deletedAt, status);
    const rows = cond
      ? this.db.select().from(verses).where(cond).all()
      : this.db.select().from(verses).all();
    return rows.sort(compareContentOrder).map(mapVerseRow);
  }

  listNamesOfGod(status: ContentStatusFilter = 'active'): NameOfGodDto[] {
    const cond = statusCondition(namesOfGod.deletedAt, status);
    const rows = cond
      ? this.db.select().from(namesOfGod).where(cond).all()
      : this.db.select().from(namesOfGod).all();
    return rows.sort(compareContentOrder).map(mapNameOfGodRow);
  }

  listBlessings(status: ContentStatusFilter = 'active'): BlessingDto[] {
    const cond = statusCondition(blessings.deletedAt, status);
    const rows = cond
      ? this.db.select().from(blessings).where(cond).all()
      : this.db.select().from(blessings).all();
    return rows.sort(compareContentOrder).map(mapBlessingRow);
  }

  createVerse(actorEmail: string, input: CreateVersePayload): VerseDto {
    const nowMs = Date.now();
    const id = uuidv7(nowMs, randomBytes);
    const ref = input.ref.trim();
    const textFemale = normalizeOptionalText(input.textFemale);

    const { result } = this.contentService.applyContentMutation<VerseDto>({
      actorEmail,
      action: 'create_verse',
      entityType: 'verse',
      entityId: id,
      nowMs,
      summarize: (item) => ({ ref: item.ref }),
      mutate: ({ db, nextVersion }) => {
        db.insert(verses)
          .values({
            id,
            ref,
            text: input.text,
            textFemale,
            version: nextVersion,
            sortOrder: null,
            tagsJson: null,
            createdAt: nowMs,
            updatedAt: nowMs,
            deletedAt: null,
          })
          .run();

        const created = db.select().from(verses).where(eq(verses.id, id)).get();
        if (!created) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        return mapVerseRow(created);
      },
    });

    return result;
  }

  updateVerse(
    actorEmail: string,
    id: string,
    input: CreateVersePayload,
    expectedVersion?: number | null,
  ): VerseDto {
    const ref = input.ref.trim();
    const textFemale = normalizeOptionalText(input.textFemale);
    let before: Record<string, unknown> | undefined;

    const { result } = this.contentService.applyContentMutation<VerseDto>({
      actorEmail,
      action: 'update_verse',
      entityType: 'verse',
      entityId: id,
      summarize: (item) => ({ ref: item.ref, before, after: auditSnapshot(item) }),
      mutate: ({ db, nextVersion, nowMs }) => {
        const existing = db.select().from(verses).where(eq(verses.id, id)).get();
        if (!existing) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        assertEditable(existing, expectedVersion);
        before = auditSnapshot(existing);

        db.update(verses)
          .set({
            ref,
            text: input.text,
            textFemale,
            version: nextVersion,
            updatedAt: nowMs,
          })
          .where(eq(verses.id, id))
          .run();

        const updated = db.select().from(verses).where(eq(verses.id, id)).get();
        if (!updated) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        return mapVerseRow(updated);
      },
    });

    return result;
  }

  createNameOfGod(actorEmail: string, input: CreateNameOfGodPayload): NameOfGodDto {
    const nowMs = Date.now();
    const id = uuidv7(nowMs, randomBytes);
    const title = input.title.trim();

    const { result } = this.contentService.applyContentMutation<NameOfGodDto>({
      actorEmail,
      action: 'create_name_of_god',
      entityType: 'name_of_god',
      entityId: id,
      nowMs,
      summarize: (item) => ({ title: item.title }),
      mutate: ({ db, nextVersion }) => {
        db.insert(namesOfGod)
          .values({
            id,
            title,
            text: input.text,
            version: nextVersion,
            sortOrder: null,
            tagsJson: null,
            createdAt: nowMs,
            updatedAt: nowMs,
            deletedAt: null,
          })
          .run();

        const created = db.select().from(namesOfGod).where(eq(namesOfGod.id, id)).get();
        if (!created) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        return mapNameOfGodRow(created);
      },
    });

    return result;
  }

  updateNameOfGod(
    actorEmail: string,
    id: string,
    input: CreateNameOfGodPayload,
    expectedVersion?: number | null,
  ): NameOfGodDto {
    const title = input.title.trim();
    let before: Record<string, unknown> | undefined;

    const { result } = this.contentService.applyContentMutation<NameOfGodDto>({
      actorEmail,
      action: 'update_name_of_god',
      entityType: 'name_of_god',
      entityId: id,
      summarize: (item) => ({ title: item.title, before, after: auditSnapshot(item) }),
      mutate: ({ db, nextVersion, nowMs }) => {
        const existing = db.select().from(namesOfGod).where(eq(namesOfGod.id, id)).get();
        if (!existing) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        assertEditable(existing, expectedVersion);
        before = auditSnapshot(existing);

        db.update(namesOfGod)
          .set({
            title,
            text: input.text,
            version: nextVersion,
            updatedAt: nowMs,
          })
          .where(eq(namesOfGod.id, id))
          .run();

        const updated = db.select().from(namesOfGod).where(eq(namesOfGod.id, id)).get();
        if (!updated) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        return mapNameOfGodRow(updated);
      },
    });

    return result;
  }

  createBlessing(actorEmail: string, input: CreateBlessingPayload): BlessingDto {
    const nowMs = Date.now();
    const id = uuidv7(nowMs, randomBytes);
    const title = input.title.trim();
    const verseRef = normalizeOptionalVerseRef(input.verseRef);

    const { result } = this.contentService.applyContentMutation<BlessingDto>({
      actorEmail,
      action: 'create_blessing',
      entityType: 'blessing',
      entityId: id,
      nowMs,
      summarize: (item) => ({ title: item.title, verseRef: item.verseRef ?? null }),
      mutate: ({ db, nextVersion }) => {
        db.insert(blessings)
          .values({
            id,
            title,
            verseRef,
            text: input.text,
            version: nextVersion,
            sortOrder: null,
            tagsJson: null,
            createdAt: nowMs,
            updatedAt: nowMs,
            deletedAt: null,
          })
          .run();

        const created = db.select().from(blessings).where(eq(blessings.id, id)).get();
        if (!created) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        return mapBlessingRow(created);
      },
    });

    return result;
  }

  updateBlessing(
    actorEmail: string,
    id: string,
    input: CreateBlessingPayload,
    expectedVersion?: number | null,
  ): BlessingDto {
    const title = input.title.trim();
    const verseRef = normalizeOptionalVerseRef(input.verseRef);
    let before: Record<string, unknown> | undefined;

    const { result } = this.contentService.applyContentMutation<BlessingDto>({
      actorEmail,
      action: 'update_blessing',
      entityType: 'blessing',
      entityId: id,
      summarize: (item) => ({
        title: item.title,
        verseRef: item.verseRef ?? null,
        before,
        after: auditSnapshot(item),
      }),
      mutate: ({ db, nextVersion, nowMs }) => {
        const existing = db.select().from(blessings).where(eq(blessings.id, id)).get();
        if (!existing) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        assertEditable(existing, expectedVersion);
        before = auditSnapshot(existing);

        db.update(blessings)
          .set({
            title,
            verseRef,
            text: input.text,
            version: nextVersion,
            updatedAt: nowMs,
          })
          .where(eq(blessings.id, id))
          .run();

        const updated = db.select().from(blessings).where(eq(blessings.id, id)).get();
        if (!updated) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        return mapBlessingRow(updated);
      },
    });

    return result;
  }

  /**
   * Replace (or clear, when `fields` is null/empty) one item's translation in `lang`. Same
   * pipeline as an Arabic edit: bumps the item version and contentVersion, audits, rebuilds snapshots.
   */
  setContentTranslation(
    actorEmail: string,
    kind: ContentKind,
    id: string,
    lang: TranslationLanguage,
    fields: TranslationFieldsInput | null,
    expectedVersion?: number | null,
  ): TranslatedItemDto {
    const next = fields ? compactTranslation(kind, validateTranslationFields(kind, fields)) : null;
    let before: ContentTranslation | null = null;
    const accessor = CONTENT_TRANSLATION_ACCESSORS[kind];

    const { result } = this.contentService.applyContentMutation<TranslatedItemDto>({
      actorEmail,
      action: next ? 'set_translation' : 'clear_translation',
      entityType: kind,
      entityId: id,
      summarize: () => ({ lang, before, after: next }),
      mutate: ({ db, nextVersion, nowMs }) => {
        const existing = accessor.findById(db, id);
        if (!existing) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        assertEditable(existing, expectedVersion);
        const map: ContentTranslations = parseContentTranslations(existing.translationsJson);
        before = map[lang] ?? null;
        const json = serializeTranslations(withTranslation(map, lang, next));
        accessor.setTranslations(db, id, json, nowMs, nextVersion);
        return { kind, id, version: nextVersion, translations: toTranslationDtos(json) };
      },
    });

    return result;
  }

  /**
   * Bulk translation upsert (e.g. from an API-key script): one transaction, one contentVersion
   * bump, one audit row and one snapshot rebuild. Per item, omitted fields keep the stored value
   * and null/empty clears it. Items whose translation does not change keep their version; when
   * nothing changes at all, nothing is written.
   */
  upsertContentTranslations(
    actorEmail: string,
    lang: TranslationLanguage,
    items: readonly TranslationUpsertItem[],
  ): UpsertTranslationsResultDto {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      const key = `${item.kind}:${item.id}`;
      if (seen.has(key)) {
        throw new BadRequestException(`items[${index}]: duplicate item ${item.kind} ${item.id}`);
      }
      seen.add(key);
    });

    // Cheap pre-check outside the write lock so a no-op batch does not bump the version.
    if (planTranslationUpsert(this.db, lang, items).length === 0) {
      return {
        contentVersion: this.contentService.getCurrentVersion(),
        updated: 0,
        unchanged: items.length,
      };
    }

    const { contentVersion, result } = this.contentService.applyContentMutation({
      actorEmail,
      action: 'upsert_translations',
      entityType: 'translations',
      entityId: lang,
      summarize: (changes: PlannedTranslationChange[]) => ({
        lang,
        updated: changes.length,
        unchanged: items.length - changes.length,
        items: changes.map(({ kind, id }) => ({ kind, id })),
      }),
      mutate: ({ db, nextVersion, nowMs }) => {
        // Re-plan under the write lock: the rows may have moved since the pre-check.
        const changes = planTranslationUpsert(db, lang, items);
        for (const change of changes) {
          CONTENT_TRANSLATION_ACCESSORS[change.kind].setTranslations(
            db,
            change.id,
            change.nextJson,
            nowMs,
            nextVersion,
          );
        }
        return changes;
      },
    });

    return { contentVersion, updated: result.length, unchanged: items.length - result.length };
  }

  /**
   * Active items with Arabic content lacking a translation in `lang` (see `missingFields`), in
   * catalog order (verses, names of God, blessings), with their Arabic source for translating.
   */
  listMissingTranslations(
    lang: TranslationLanguage,
    kind: ContentKind | null,
    limit: number,
    offset: number,
  ): MissingTranslationsPageDto {
    const missing: MissingTranslationDto[] = [];
    for (const k of kind ? [kind] : CONTENT_KIND_ORDER) {
      const rows = CONTENT_TRANSLATION_ACCESSORS[k].listActive(this.db).sort(compareContentOrder);
      for (const row of rows) {
        const translation = parseContentTranslations(row.translationsJson)[lang];
        const missingFields = missingTranslationFields(k, row, translation, lang);
        if (missingFields.length === 0) {
          continue;
        }
        missing.push({
          kind: k,
          id: row.id,
          version: row.version,
          title: row.title ?? null,
          text: row.text,
          textFemale: row.textFemale ?? null,
          ref: row.ref ?? null,
          verseRef: row.verseRef ?? null,
          missingFields,
          translation: translation ? toTranslationDto(lang, translation) : null,
        });
      }
    }
    return { lang, total: missing.length, items: missing.slice(offset, offset + limit) };
  }

  softDeleteContent(actorEmail: string, kind: ContentKind, id: string): boolean {
    return this.mutateDeletedState(actorEmail, kind, id, true);
  }

  restoreContent(actorEmail: string, kind: ContentKind, id: string): boolean {
    return this.mutateDeletedState(actorEmail, kind, id, false);
  }

  private mutateDeletedState(
    actorEmail: string,
    kind: ContentKind,
    id: string,
    shouldDelete: boolean,
  ): boolean {
    const accessor = CONTENT_DELETE_ACCESSORS[kind];
    const { result } = this.contentService.applyContentMutation({
      actorEmail,
      action: shouldDelete ? 'soft_delete' : 'restore',
      entityType: kind,
      entityId: id,
      summarize: () => ({ kind, id }),
      mutate: ({ db, nextVersion, nowMs }) => {
        const existing = accessor.findById(db, id);
        if (!existing) {
          throw new NotFoundException('CONTENT_ITEM_NOT_FOUND');
        }
        if (shouldDelete && existing.deletedAt !== null) {
          throw new BadRequestException('CONTENT_ALREADY_DELETED');
        }
        if (!shouldDelete && existing.deletedAt === null) {
          throw new BadRequestException('CONTENT_NOT_DELETED');
        }

        accessor.setDeletedAt(
          db,
          id,
          shouldDelete ? nowMs : null,
          nowMs,
          nextVersion,
        );
        return true;
      },
    });

    return result;
  }
}
