import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { BlessingDto, NameOfGodDto, VerseDto } from '../content/content.resolver';

/** One language's translation of an item (admin view; public payloads are already localized). */
@ObjectType()
export class ContentTranslationDto {
  @Field(() => String, { description: 'Language code, e.g. "en".' })
  lang!: string;

  @Field(() => String, { nullable: true })
  title?: string | null;

  @Field(() => String, { nullable: true })
  text?: string | null;

  @Field(() => String, { nullable: true })
  textFemale?: string | null;

  @Field(() => String, { nullable: true })
  ref?: string | null;

  @Field(() => String, { nullable: true })
  verseRef?: string | null;
}

@ObjectType()
export class AdminVerseDto extends VerseDto {
  @Field(() => [ContentTranslationDto])
  translations!: ContentTranslationDto[];
}

@ObjectType()
export class AdminNameOfGodDto extends NameOfGodDto {
  @Field(() => [ContentTranslationDto])
  translations!: ContentTranslationDto[];
}

@ObjectType()
export class AdminBlessingDto extends BlessingDto {
  @Field(() => [ContentTranslationDto])
  translations!: ContentTranslationDto[];
}

/** Fields of one translation. Empty/whitespace values clear the field. */
@InputType()
export class ContentTranslationInput {
  @Field(() => String, { nullable: true, description: 'Names of God and blessings.' })
  title?: string | null;

  @Field(() => String, { nullable: true })
  text?: string | null;

  @Field(() => String, { nullable: true, description: 'Verses only; requires text.' })
  textFemale?: string | null;

  @Field(() => String, { nullable: true, description: 'Verses only (e.g. "John 3:16").' })
  ref?: string | null;

  @Field(() => String, { nullable: true, description: 'Blessings only.' })
  verseRef?: string | null;
}

/** One item of a bulk translation upsert. Omitted fields keep their stored translation. */
@InputType()
export class ContentTranslationItemInput extends ContentTranslationInput {
  @Field(() => String, { description: 'verse | name_of_god | blessing' })
  kind!: string;

  @Field(() => ID)
  id!: string;
}

/** An item's translations after `setContentTranslation`. */
@ObjectType()
export class TranslatedItemDto {
  @Field(() => String)
  kind!: string;

  @Field(() => ID)
  id!: string;

  @Field(() => Int)
  version!: number;

  @Field(() => [ContentTranslationDto])
  translations!: ContentTranslationDto[];
}

@ObjectType()
export class UpsertTranslationsResultDto {
  @Field(() => Int, { description: 'Content version after the write (unchanged when nothing changed).' })
  contentVersion!: number;

  @Field(() => Int, { description: 'Items whose translation changed (their version was bumped).' })
  updated!: number;

  @Field(() => Int, { description: 'Items sent with the same translation already stored.' })
  unchanged!: number;
}

/** An active item that lacks some translation in the requested language, with its Arabic source. */
@ObjectType()
export class MissingTranslationDto {
  @Field(() => String)
  kind!: string;

  @Field(() => ID)
  id!: string;

  @Field(() => Int)
  version!: number;

  @Field(() => String, { nullable: true })
  title?: string | null;

  @Field(() => String)
  text!: string;

  @Field(() => String, { nullable: true })
  textFemale?: string | null;

  @Field(() => String, { nullable: true })
  ref?: string | null;

  @Field(() => String, { nullable: true })
  verseRef?: string | null;

  @Field(() => [String], {
    description: 'Fields with Arabic content but no translation (e.g. ["text", "ref"]).',
  })
  missingFields!: string[];

  @Field(() => ContentTranslationDto, {
    nullable: true,
    description: 'The partial translation already stored, if any.',
  })
  translation?: ContentTranslationDto | null;
}

@ObjectType()
export class MissingTranslationsPageDto {
  @Field(() => String)
  lang!: string;

  @Field(() => Int, { description: 'All matching items (before limit/offset).' })
  total!: number;

  @Field(() => [MissingTranslationDto])
  items!: MissingTranslationDto[];
}
