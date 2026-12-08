import { UseGuards } from '@nestjs/common';
import {
  Args,
  Context,
  Field,
  Float,
  ID,
  Mutation,
  ObjectType,
  Query,
  Resolver,
} from '@nestjs/graphql';
import { z } from 'zod';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AdminApiKeysService, type ApiKeyRow } from './admin-api-keys.service';
import { AdminAuthGuard, requireSessionAdmin } from './admin-auth.guard';
import type { AdminRequest } from './admin-auth.service';

const apiKeyNameSchema = z.string().trim().min(1, 'API_KEY_NAME_REQUIRED').max(64);
const idSchema = z.string().trim().min(1).max(64);

@ObjectType()
export class ApiKeyDto {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  name!: string;

  @Field(() => String, { description: 'First characters of the key, for recognizing it.' })
  keyPrefix!: string;

  @Field(() => String)
  createdByEmail!: string;

  @Field(() => Float)
  createdAt!: number;

  @Field(() => Float, { nullable: true })
  lastUsedAt!: number | null;

  @Field(() => Float, { nullable: true })
  revokedAt!: number | null;
}

@ObjectType()
export class CreatedApiKeyDto {
  @Field(() => ApiKeyDto)
  apiKey!: ApiKeyDto;

  @Field(() => String, { description: 'The plaintext key. Shown once; it cannot be retrieved again.' })
  key!: string;
}

function toDto(row: ApiKeyRow): ApiKeyDto {
  return {
    id: row.id,
    name: row.name,
    keyPrefix: row.keyPrefix,
    createdByEmail: row.createdByEmail,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    revokedAt: row.revokedAt,
  };
}

/** API-key management: signed-in (session) admins only; API-key callers are refused. */
@UseGuards(AdminAuthGuard)
@Resolver()
export class AdminApiKeysResolver {
  constructor(private readonly apiKeysService: AdminApiKeysService) {}

  @Query(() => [ApiKeyDto])
  apiKeys(@Context() ctx: { req: AdminRequest }): ApiKeyDto[] {
    requireSessionAdmin(ctx.req.adminUser);
    return this.apiKeysService.list().map(toDto);
  }

  @Mutation(() => CreatedApiKeyDto)
  createApiKey(
    @Args('name', { type: () => String }, new ZodValidationPipe(apiKeyNameSchema))
    name: string,
    @Context() ctx: { req: AdminRequest },
  ): CreatedApiKeyDto {
    const admin = requireSessionAdmin(ctx.req.adminUser);
    const { row, key } = this.apiKeysService.create(admin.email, name);
    return { apiKey: toDto(row), key };
  }

  @Mutation(() => ApiKeyDto)
  revokeApiKey(
    @Args('id', { type: () => ID }, new ZodValidationPipe(idSchema))
    id: string,
    @Context() ctx: { req: AdminRequest },
  ): ApiKeyDto {
    const admin = requireSessionAdmin(ctx.req.adminUser);
    return toDto(this.apiKeysService.revoke(admin.email, id));
  }
}
