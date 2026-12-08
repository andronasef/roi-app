import { UnauthorizedException, UseGuards } from '@nestjs/common';
import {
  Args,
  Context,
  Field,
  ID,
  InputType,
  Int,
  Mutation,
  Query,
  Resolver,
} from '@nestjs/graphql';
import {
  type ContentKind,
  contentKindSchema,
  personalizedTextSchema,
  plainTextSchema,
} from '@roi/shared';
import { z } from 'zod';
import { AdminAuthGuard } from '../admin-auth/admin-auth.guard';
import type { AdminRequest } from '../admin-auth/admin-auth.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  parseTranslationLanguage,
  type TranslationFieldsInput,
  validateTranslationFields,
} from '../content/translations';
import {
  AdminBlessingDto as BlessingDto,
  AdminNameOfGodDto as NameOfGodDto,
  AdminVerseDto as VerseDto,
  ContentTranslationInput,
  ContentTranslationItemInput,
  MissingTranslationsPageDto,
  TranslatedItemDto,
  UpsertTranslationsResultDto,
} from './admin-content.dto';
import {
  AdminContentService,
  type ContentStatusFilter,
  type TranslationUpsertItem,
} from './admin-content.service';

const EMPTY_TEXT_ERROR = 'النص لا يمكن أن يكون فارغاً';

const trimmedTitleOrRefSchema = z.string().trim().min(1, EMPTY_TEXT_ERROR).max(200);

const coercedOptionalVerseRefSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    }
    return val ?? null;
  },
  z.string().trim().min(1, EMPTY_TEXT_ERROR).max(200).nullable(),
);

const idSchema = z.string().trim().min(1).max(64);

/** Structural shape of translation fields; the content rules run in `validateTranslationFields`. */
const rawTranslationField = z.string().max(6000).nullable().optional();
const rawTranslationShape = {
  title: rawTranslationField,
  text: rawTranslationField,
  textFemale: rawTranslationField,
  ref: rawTranslationField,
  verseRef: rawTranslationField,
};
const translationInputSchema = z.object(rawTranslationShape).nullable().optional();

export const MAX_TRANSLATION_BATCH = 200;
const translationItemsSchema = z
  .array(z.object({ kind: contentKindSchema, id: idSchema, ...rawTranslationShape }))
  .min(1, 'items must not be empty')
  .max(MAX_TRANSLATION_BATCH, `at most ${MAX_TRANSLATION_BATCH} items per call`);

const optionalKindSchema = contentKindSchema
  .nullable()
  .optional()
  .transform((value) => value ?? null);
const missingLimitSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .nullable()
  .optional()
  .transform((value) => value ?? 100);
const offsetSchema = z
  .number()
  .int()
  .min(0)
  .max(100_000)
  .nullable()
  .optional()
  .transform((value) => value ?? 0);

/** Keep only the translation keys the caller actually sent (absent = keep when merging). */
function pickTranslationFields(input: Record<string, unknown>): TranslationFieldsInput {
  const out: TranslationFieldsInput = {};
  for (const key of ['title', 'text', 'textFemale', 'ref', 'verseRef'] as const) {
    if (key in input && input[key] !== undefined) {
      out[key] = input[key] as string | null;
    }
  }
  return out;
}

const contentStatusFilterSchema = z
  .enum(['active', 'deleted', 'all'])
  .nullable()
  .optional()
  .transform((value): ContentStatusFilter => value ?? 'active');

export const verseMutationInputSchema = personalizedTextSchema.extend({
  ref: trimmedTitleOrRefSchema,
});

export const nameOfGodMutationInputSchema = plainTextSchema.extend({
  title: trimmedTitleOrRefSchema,
});

export const blessingMutationInputSchema = plainTextSchema.extend({
  title: trimmedTitleOrRefSchema,
  verseRef: coercedOptionalVerseRefSchema.optional(),
});

@InputType()
export class CreateVerseInput {
  @Field(() => String)
  ref!: string;

  @Field(() => String)
  text!: string;

  @Field(() => String, { nullable: true })
  textFemale?: string | null;
}

@InputType()
export class UpdateVerseInput {
  @Field(() => String)
  ref!: string;

  @Field(() => String)
  text!: string;

  @Field(() => String, { nullable: true })
  textFemale?: string | null;
}

@InputType()
export class CreateNameOfGodInput {
  @Field(() => String)
  title!: string;

  @Field(() => String)
  text!: string;
}

@InputType()
export class UpdateNameOfGodInput {
  @Field(() => String)
  title!: string;

  @Field(() => String)
  text!: string;
}

@InputType()
export class CreateBlessingInput {
  @Field(() => String)
  title!: string;

  @Field(() => String, { nullable: true })
  verseRef?: string | null;

  @Field(() => String)
  text!: string;
}

@InputType()
export class UpdateBlessingInput {
  @Field(() => String)
  title!: string;

  @Field(() => String, { nullable: true })
  verseRef?: string | null;

  @Field(() => String)
  text!: string;
}

function requireActorEmail(ctx: { req: AdminRequest }): string {
  const email = ctx.req.adminUser?.email;
  if (!email) {
    throw new UnauthorizedException('ADMIN_SESSION_REQUIRED');
  }
  return email;
}

@UseGuards(AdminAuthGuard)
@Resolver()
export class AdminContentResolver {
  constructor(private readonly adminContentService: AdminContentService) {}

  @Query(() => Int)
  adminContentVersion(): number {
    return this.adminContentService.getContentVersion();
  }

  @Query(() => [VerseDto])
  adminVerses(
    @Args(
      'status',
      { type: () => String, nullable: true, defaultValue: 'active' },
      new ZodValidationPipe(contentStatusFilterSchema),
    )
    status: ContentStatusFilter,
  ): VerseDto[] {
    return this.adminContentService.listVerses(status);
  }

  @Query(() => [NameOfGodDto])
  adminNamesOfGod(
    @Args(
      'status',
      { type: () => String, nullable: true, defaultValue: 'active' },
      new ZodValidationPipe(contentStatusFilterSchema),
    )
    status: ContentStatusFilter,
  ): NameOfGodDto[] {
    return this.adminContentService.listNamesOfGod(status);
  }

  @Query(() => [BlessingDto])
  adminBlessings(
    @Args(
      'status',
      { type: () => String, nullable: true, defaultValue: 'active' },
      new ZodValidationPipe(contentStatusFilterSchema),
    )
    status: ContentStatusFilter,
  ): BlessingDto[] {
    return this.adminContentService.listBlessings(status);
  }

  @Mutation(() => VerseDto)
  createVerse(
    @Args('input', new ZodValidationPipe(verseMutationInputSchema))
    input: CreateVerseInput,
    @Context() ctx: { req: AdminRequest },
  ): VerseDto {
    return this.adminContentService.createVerse(requireActorEmail(ctx), input);
  }

  @Mutation(() => VerseDto)
  updateVerse(
    @Args('id', { type: () => ID }, new ZodValidationPipe(idSchema))
    id: string,
    @Args('input', new ZodValidationPipe(verseMutationInputSchema))
    input: UpdateVerseInput,
    @Args('expectedVersion', { type: () => Int, nullable: true })
    expectedVersion: number | null | undefined,
    @Context() ctx: { req: AdminRequest },
  ): VerseDto {
    return this.adminContentService.updateVerse(requireActorEmail(ctx), id, input, expectedVersion);
  }

  @Mutation(() => NameOfGodDto)
  createNameOfGod(
    @Args('input', new ZodValidationPipe(nameOfGodMutationInputSchema))
    input: CreateNameOfGodInput,
    @Context() ctx: { req: AdminRequest },
  ): NameOfGodDto {
    return this.adminContentService.createNameOfGod(requireActorEmail(ctx), input);
  }

  @Mutation(() => NameOfGodDto)
  updateNameOfGod(
    @Args('id', { type: () => ID }, new ZodValidationPipe(idSchema))
    id: string,
    @Args('input', new ZodValidationPipe(nameOfGodMutationInputSchema))
    input: UpdateNameOfGodInput,
    @Args('expectedVersion', { type: () => Int, nullable: true })
    expectedVersion: number | null | undefined,
    @Context() ctx: { req: AdminRequest },
  ): NameOfGodDto {
    return this.adminContentService.updateNameOfGod(requireActorEmail(ctx), id, input, expectedVersion);
  }

  @Mutation(() => BlessingDto)
  createBlessing(
    @Args('input', new ZodValidationPipe(blessingMutationInputSchema))
    input: CreateBlessingInput,
    @Context() ctx: { req: AdminRequest },
  ): BlessingDto {
    return this.adminContentService.createBlessing(requireActorEmail(ctx), input);
  }

  @Mutation(() => BlessingDto)
  updateBlessing(
    @Args('id', { type: () => ID }, new ZodValidationPipe(idSchema))
    id: string,
    @Args('input', new ZodValidationPipe(blessingMutationInputSchema))
    input: UpdateBlessingInput,
    @Args('expectedVersion', { type: () => Int, nullable: true })
    expectedVersion: number | null | undefined,
    @Context() ctx: { req: AdminRequest },
  ): BlessingDto {
    return this.adminContentService.updateBlessing(requireActorEmail(ctx), id, input, expectedVersion);
  }

  @Mutation(() => TranslatedItemDto, {
    description:
      'Replace one item\'s translation in `lang` (null or all-empty clears it). Bumps the item version.',
  })
  setContentTranslation(
    @Args('kind', { type: () => String }, new ZodValidationPipe(contentKindSchema))
    kind: ContentKind,
    @Args('id', { type: () => ID }, new ZodValidationPipe(idSchema))
    id: string,
    @Args('lang', { type: () => String })
    lang: string,
    @Args(
      'translation',
      { type: () => ContentTranslationInput, nullable: true },
      new ZodValidationPipe(translationInputSchema),
    )
    translation: ContentTranslationInput | null | undefined,
    @Args('expectedVersion', { type: () => Int, nullable: true })
    expectedVersion: number | null | undefined,
    @Context() ctx: { req: AdminRequest },
  ): TranslatedItemDto {
    const targetLang = parseTranslationLanguage(lang);
    const fields = translation
      ? pickTranslationFields(translation as unknown as Record<string, unknown>)
      : null;
    return this.adminContentService.setContentTranslation(
      requireActorEmail(ctx),
      kind,
      id,
      targetLang,
      fields,
      expectedVersion,
    );
  }

  @Mutation(() => UpsertTranslationsResultDto, {
    description:
      'Bulk upsert translations in one transaction (max 200 items). Omitted fields keep the stored value; null/empty clears.',
  })
  upsertContentTranslations(
    @Args('lang', { type: () => String })
    lang: string,
    @Args(
      'items',
      { type: () => [ContentTranslationItemInput] },
      new ZodValidationPipe(translationItemsSchema),
    )
    items: (ContentTranslationItemInput & { kind: ContentKind })[],
    @Context() ctx: { req: AdminRequest },
  ): UpsertTranslationsResultDto {
    const targetLang = parseTranslationLanguage(lang);
    const validated: TranslationUpsertItem[] = items.map((item, index) => ({
      kind: item.kind,
      id: item.id,
      fields: validateTranslationFields(
        item.kind,
        pickTranslationFields(item as unknown as Record<string, unknown>),
        `items[${index}].`,
      ),
    }));
    return this.adminContentService.upsertContentTranslations(
      requireActorEmail(ctx),
      targetLang,
      validated,
    );
  }

  @Query(() => MissingTranslationsPageDto, {
    description:
      'Active items lacking a translation in `lang` (optionally one kind), with their Arabic source.',
  })
  adminMissingTranslations(
    @Args('lang', { type: () => String })
    lang: string,
    @Args(
      'kind',
      { type: () => String, nullable: true },
      new ZodValidationPipe(optionalKindSchema),
    )
    kind: ContentKind | null,
    @Args(
      'limit',
      { type: () => Int, nullable: true, defaultValue: 100 },
      new ZodValidationPipe(missingLimitSchema),
    )
    limit: number,
    @Args(
      'offset',
      { type: () => Int, nullable: true, defaultValue: 0 },
      new ZodValidationPipe(offsetSchema),
    )
    offset: number,
  ): MissingTranslationsPageDto {
    return this.adminContentService.listMissingTranslations(
      parseTranslationLanguage(lang),
      kind,
      limit,
      offset,
    );
  }

  @Mutation(() => Boolean)
  softDeleteContent(
    @Args('kind', { type: () => String }, new ZodValidationPipe(contentKindSchema))
    kind: ContentKind,
    @Args('id', { type: () => ID }, new ZodValidationPipe(idSchema))
    id: string,
    @Context() ctx: { req: AdminRequest },
  ): boolean {
    return this.adminContentService.softDeleteContent(requireActorEmail(ctx), kind, id);
  }

  @Mutation(() => Boolean)
  restoreContent(
    @Args('kind', { type: () => String }, new ZodValidationPipe(contentKindSchema))
    kind: ContentKind,
    @Args('id', { type: () => ID }, new ZodValidationPipe(idSchema))
    id: string,
    @Context() ctx: { req: AdminRequest },
  ): boolean {
    return this.adminContentService.restoreContent(requireActorEmail(ctx), kind, id);
  }
}
