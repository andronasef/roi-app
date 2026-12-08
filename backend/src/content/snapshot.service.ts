import { Inject, Injectable, ServiceUnavailableException, type OnModuleInit } from '@nestjs/common';
import {
  type AppLanguage,
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  snapshotTypeSchema,
  type SnapshotType,
} from '@roi/shared';
import { eq } from 'drizzle-orm';
import type { BackendEnv } from '../config/env';
import { CONTENT_META_SINGLETON_ID, type BackendDatabase } from '../db/client';
import { BACKEND_ENV, DRIZZLE_DB } from '../db/drizzle.module';
import { contentMeta } from '../db/schema';
import {
  readSnapshotFromDisk,
  rebuildAllSnapshots,
  type RebuildSnapshotsResult,
  type SnapshotArtifact,
} from './snapshot-builder';

type CacheKey = `${AppLanguage}:${SnapshotType}`;

const cacheKey = (lang: AppLanguage, type: SnapshotType): CacheKey => `${lang}:${type}`;

/** Every (language, type) pair a snapshot is pre-built for. */
function allKeys(): { lang: AppLanguage; type: SnapshotType }[] {
  return SUPPORTED_LANGUAGES.flatMap((lang) =>
    snapshotTypeSchema.options.map((type) => ({ lang, type })),
  );
}

@Injectable()
export class SnapshotService implements OnModuleInit {
  private readonly cache = new Map<CacheKey, SnapshotArtifact>();

  constructor(
    @Inject(DRIZZLE_DB) private readonly db: BackendDatabase,
    @Inject(BACKEND_ENV) private readonly env: BackendEnv,
  ) {}

  onModuleInit(): void {
    this.loadOrRebuild();
  }

  private getDbContentVersion(): number {
    const metaRow = this.db
      .select()
      .from(contentMeta)
      .where(eq(contentMeta.id, CONTENT_META_SINGLETON_ID))
      .get();
    return metaRow?.contentVersion ?? 0;
  }

  private loadOrRebuild(): void {
    const dbVersion = this.getDbContentVersion();
    const loaded = new Map<CacheKey, SnapshotArtifact>();

    for (const { lang, type } of allKeys()) {
      let artifact: SnapshotArtifact | null = null;
      try {
        artifact = readSnapshotFromDisk(this.env.DATA_DIR, type, lang);
      } catch {
        // Snapshots are derived data: a corrupt or schema-incompatible file is rebuilt, not fatal.
      }
      if (!artifact || artifact.contentVersion !== dbVersion) {
        // A missing language file (e.g. first boot after adding a language) also triggers a rebuild.
        this.refreshCache();
        return;
      }
      loaded.set(cacheKey(lang, type), artifact);
    }

    this.cache.clear();
    for (const [key, artifact] of loaded) {
      this.cache.set(key, artifact);
    }
  }

  /** Rebuild all `.json.gz` snapshots (every language) from SQLite and swap the in-memory cache. */
  refreshCache(nowMs = Date.now()): RebuildSnapshotsResult {
    const rebuilt = rebuildAllSnapshots(this.db, this.env.DATA_DIR, nowMs);
    this.cache.clear();
    for (const { lang, type } of allKeys()) {
      this.cache.set(cacheKey(lang, type), rebuilt.byLanguage[lang][type]);
    }
    return rebuilt;
  }

  /**
   * The DB is the source of truth: `seed`/`restore` run out-of-process and cannot touch this
   * in-memory cache, so rebuild whenever the cached version no longer matches the DB.
   */
  private refreshIfStale(): void {
    const dbVersion = this.getDbContentVersion();
    const stale = allKeys().some(
      ({ lang, type }) => this.cache.get(cacheKey(lang, type))?.contentVersion !== dbVersion,
    );
    if (stale) {
      this.refreshCache();
    }
  }

  /** Return the cached pre-built snapshot artifact for the requested type and language. */
  getSnapshot(type: SnapshotType, lang: AppLanguage = DEFAULT_LANGUAGE): SnapshotArtifact {
    this.refreshIfStale();
    const cached = this.cache.get(cacheKey(lang, type));
    if (cached) {
      return cached;
    }
    throw new ServiceUnavailableException(`Snapshot for '${type}' is not ready`);
  }

  /** Return true when every public content snapshot (all languages) is cached and ready. */
  areSnapshotsReady(): boolean {
    this.refreshIfStale();
    return allKeys().every(({ lang, type }) => this.cache.has(cacheKey(lang, type)));
  }
}
