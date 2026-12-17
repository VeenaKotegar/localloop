import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import type { PGlite } from '@electric-sql/pglite';
import { DbQueryResult, DbRunner } from '../common/types';

export type DatabaseEngine = 'postgres' | 'embedded-pglite';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy, DbRunner {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool | null = null;
  private pglite: PGlite | null = null;
  private engine: DatabaseEngine = 'postgres';
  private initPromise: Promise<void> | null = null;

  async onModuleInit(): Promise<void> {
    await this.ensureReady();
  }

  ensureReady(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initialize();
    }
    return this.initPromise;
  }

  private async initialize(): Promise<void> {
    const useEmbedded = process.env.USE_EMBEDDED_PG === 'true';
    const databaseUrl = process.env.DATABASE_URL;

    if (!useEmbedded && !databaseUrl) {
      throw new Error(
        'Database not configured. Set DATABASE_URL in backend/.env for PostgreSQL/Supabase, or set USE_EMBEDDED_PG=true for local embedded PostgreSQL.',
      );
    }

    if (useEmbedded) {
      this.engine = 'embedded-pglite';
      const { PGlite: PGliteCtor } = await import('@electric-sql/pglite');
      const dataDir = process.env.EMBEDDED_PG_DIR;
      this.pglite = dataDir ? new PGliteCtor(dataDir) : new PGliteCtor();
      await this.pglite.waitReady;
      await this.applySchema();
      this.logger.log(
        dataDir
          ? `Connected to embedded PostgreSQL (PGlite) at ${dataDir}`
          : 'Connected to in-memory embedded PostgreSQL (PGlite)',
      );
      return;
    }

    this.engine = 'postgres';
    const useSsl =
      process.env.PG_SSL !== 'false' &&
      !String(databaseUrl).includes('localhost') &&
      !String(databaseUrl).includes('127.0.0.1');
    this.pool = new Pool({
      connectionString: databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      max: 10,
    });

    await this.pool.query('SELECT 1');
    if (process.env.AUTO_MIGRATE !== 'false') {
      await this.applySchema();
    }
    this.logger.log('Connected to PostgreSQL / Supabase');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.initPromise) {
      try {
        await this.initPromise;
      } catch {
        // initialization failed; proceed with cleanup
      }
    }
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
    if (this.pglite) {
      await this.pglite.close();
      this.pglite = null;
    }
    this.initPromise = null;
  }

  getEngine(): DatabaseEngine {
    return this.engine;
  }

  private resolveSchemaPaths(): string[] {
    const migrationFiles = [
      'supabase/migrations/001_localloop_schema.sql',
      'supabase/migrations/004_localloop_extensions.sql',
      'supabase/migrations/006_referral_codes.sql',
      'supabase/migrations/008_multiyear_developer_subscriptions.sql',
    ];
    return migrationFiles.map((relPath) => {
      const candidates = [
        resolve(process.cwd(), relPath),
        resolve(process.cwd(), '..', relPath),
        resolve(__dirname, '../../..', relPath),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          return candidate;
        }
      }
      throw new Error(`Could not locate ${relPath}`);
    });
  }

  async applySchema(): Promise<void> {
    const paths = this.resolveSchemaPaths();
    for (const filePath of paths) {
      const schemaSql = readFileSync(filePath, 'utf8');
      if (this.pglite) {
        await this.pglite.exec(schemaSql);
      } else if (this.pool) {
        await this.pool.query(schemaSql);
      }
    }
  }

  async query<T extends Record<string, unknown>>(
    sql: string,
    params: readonly unknown[] = [],
  ): Promise<DbQueryResult<T>> {
    await this.ensureReady();
    if (this.pglite) {
      const result = await this.pglite.query<T>(sql, [...params]);
      return {
        rows: result.rows,
        rowCount: result.rows.length > 0 ? result.rows.length : (result.affectedRows ?? 0),
      };
    }
    if (!this.pool) {
      throw new Error('PostgreSQL pool is not initialized');
    }
    const result = await this.pool.query<T>(sql, [...params]);
    return {
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length,
    };
  }

  async transaction<T>(fn: (tx: DbRunner) => Promise<T>): Promise<T> {
    await this.ensureReady();
    if (this.pglite) {
      return this.pglite.transaction(async (pgTx) => {
        const runner: DbRunner = {
          query: async <R extends Record<string, unknown>>(
            sql: string,
            params: readonly unknown[] = [],
          ): Promise<DbQueryResult<R>> => {
            const res = await pgTx.query<R>(sql, [...params]);
            return {
              rows: res.rows,
              rowCount: res.rows.length > 0 ? res.rows.length : (res.affectedRows ?? 0),
            };
          },
        };
        return fn(runner);
      });
    }

    if (!this.pool) {
      throw new Error('PostgreSQL pool is not initialized');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const runner: DbRunner = {
        query: async <R extends Record<string, unknown>>(
          sql: string,
          params: readonly unknown[] = [],
        ): Promise<DbQueryResult<R>> => {
          const res = await client.query<R>(sql, [...params]);
          return {
            rows: res.rows,
            rowCount: res.rowCount ?? res.rows.length,
          };
        },
      };
      const output = await fn(runner);
      await client.query('COMMIT');
      return output;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
