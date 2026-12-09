import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { uuidv7 } from '@roi/shared';
import type Database from 'better-sqlite3';
import { desc, eq } from 'drizzle-orm';
import { CONTENT_META_SINGLETON_ID, type BackendDatabase } from '../db/client';
import { DRIZZLE_DB, SQLITE_DB } from '../db/drizzle.module';
import { adminApiKeys, auditLog, contentMeta } from '../db/schema';
import { AdminAuthService, type AdminUser } from './admin-auth.service';

/** Plaintext keys look like `roi_<43+ base64url chars>` (32 random bytes). */
export const API_KEY_PREFIX = 'roi_';
const API_KEY_RANDOM_BYTES = 32;
/** `roi_` + 8 random chars: shown in the dashboard and used to find the candidate row. */
const DISPLAY_PREFIX_LENGTH = API_KEY_PREFIX.length + 8;
const API_KEY_FORMAT = /^roi_[A-Za-z0-9_-]{43,128}$/;
/** `last_used_at` is refreshed at most once a minute per key (avoids a write on every request). */
const LAST_USED_WRITE_INTERVAL_MS = 60_000;

export type ApiKeyRow = typeof adminApiKeys.$inferSelect;

export interface CreatedApiKey {
  readonly row: ApiKeyRow;
  /** The plaintext key. Returned once; only its SHA-256 is stored. */
  readonly key: string;
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** True when a header value is shaped like one of our API keys (so the guard tries key auth). */
export function looksLikeApiKey(value: string | undefined): value is string {
  return typeof value === 'string' && value.startsWith(API_KEY_PREFIX);
}

/** The audit-log actor for calls made with a key. */
export function apiKeyActor(name: string): string {
  return `api-key:${name}`;
}

/**
 * Dashboard API keys for scripts (e.g. pushing translations). Keys are random, stored only as
 * SHA-256 hashes, compared in constant time, and can be revoked. Never log a key.
 */
@Injectable()
export class AdminApiKeysService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: BackendDatabase,
    @Inject(SQLITE_DB) private readonly sqlite: Database.Database,
    private readonly adminAuthService: AdminAuthService,
  ) {}

  list(): ApiKeyRow[] {
    return this.db.select().from(adminApiKeys).orderBy(desc(adminApiKeys.createdAt)).all();
  }

  create(actorEmail: string, name: string, nowMs = Date.now()): CreatedApiKey {
    const key = `${API_KEY_PREFIX}${randomBytes(API_KEY_RANDOM_BYTES).toString('base64url')}`;
    const row: ApiKeyRow = {
      id: uuidv7(nowMs, randomBytes),
      name,
      keyHash: sha256Hex(key),
      keyPrefix: key.slice(0, DISPLAY_PREFIX_LENGTH),
      createdByEmail: actorEmail,
      createdAt: nowMs,
      lastUsedAt: null,
      revokedAt: null,
    };

    this.sqlite.transaction(() => {
      this.db.insert(adminApiKeys).values(row).run();
      this.writeAudit(actorEmail, 'create_api_key', row, nowMs);
    })();

    return { row, key };
  }

  revoke(actorEmail: string, id: string, nowMs = Date.now()): ApiKeyRow {
    return this.sqlite.transaction(() => {
      const existing = this.db.select().from(adminApiKeys).where(eq(adminApiKeys.id, id)).get();
      if (!existing) {
        throw new NotFoundException('API_KEY_NOT_FOUND');
      }
      if (existing.revokedAt !== null) {
        return existing;
      }
      this.db
        .update(adminApiKeys)
        .set({ revokedAt: nowMs })
        .where(eq(adminApiKeys.id, id))
        .run();
      this.writeAudit(actorEmail, 'revoke_api_key', existing, nowMs);
      return { ...existing, revokedAt: nowMs };
    })();
  }

  /**
   * Resolve a presented key to the admin identity used for the request. Unknown, malformed and
   * revoked keys are rejected; the hash comparison is constant-time.
   */
  authenticate(presented: string, nowMs = Date.now()): AdminUser {
    if (!API_KEY_FORMAT.test(presented)) {
      throw new UnauthorizedException('API_KEY_INVALID');
    }
    const presentedHash = Buffer.from(sha256Hex(presented), 'hex');
    const candidates = this.db
      .select()
      .from(adminApiKeys)
      .where(eq(adminApiKeys.keyPrefix, presented.slice(0, DISPLAY_PREFIX_LENGTH)))
      .all();

    const match = candidates.find((row) => {
      const stored = Buffer.from(row.keyHash, 'hex');
      return stored.length === presentedHash.length && timingSafeEqual(stored, presentedHash);
    });
    if (!match) {
      throw new UnauthorizedException('API_KEY_INVALID');
    }
    if (match.revokedAt !== null) {
      throw new UnauthorizedException('API_KEY_REVOKED');
    }
    if (!this.adminAuthService.isAllowlisted(match.createdByEmail)) {
      throw new UnauthorizedException('API_KEY_OWNER_NOT_ALLOWLISTED');
    }

    if (match.lastUsedAt === null || nowMs - match.lastUsedAt >= LAST_USED_WRITE_INTERVAL_MS) {
      this.db
        .update(adminApiKeys)
        .set({ lastUsedAt: nowMs })
        .where(eq(adminApiKeys.id, match.id))
        .run();
    }

    return {
      sub: `api-key:${match.id}`,
      email: apiKeyActor(match.name),
      authMethod: 'api_key',
    };
  }

  /** Key management is audited too; it does not change content, so the version is not bumped. */
  private writeAudit(actorEmail: string, action: string, row: ApiKeyRow, nowMs: number): void {
    const contentVersion =
      this.db
        .select()
        .from(contentMeta)
        .where(eq(contentMeta.id, CONTENT_META_SINGLETON_ID))
        .get()?.contentVersion ?? 0;
    this.db
      .insert(auditLog)
      .values({
        id: uuidv7(nowMs, randomBytes),
        actorEmail,
        action,
        entityType: 'api_key',
        entityId: row.id,
        contentVersion,
        summaryJson: JSON.stringify({ name: row.name, keyPrefix: row.keyPrefix }),
        createdAt: nowMs,
      })
      .run();
  }
}
