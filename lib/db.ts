import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../db/schema';

export type Database = PostgresJsDatabase<typeof schema>;

const FALLBACK_DB_URL = 'postgresql://postgres:postgres@localhost:5432/postgres';
const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for('__cloudflare-context__');

let warnedDirectSupabaseUrl = false;

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function getSafeConnectionString(): string {
  const raw = (process.env.DATABASE_URL || '').replace(/^['"]|['"]$/g, '').trim();
  if (!raw) return FALLBACK_DB_URL;

  try {
    new URL(raw);
    return raw;
  } catch {
    // Handle unescaped special characters (including @, #, ?, %) in user/password portion
    const match = raw.match(/^(postgres(?:ql)?:\/\/)([^:@]+):(.+)@([^@]+)$/i);
    if (match) {
      const [, scheme, user, pass, rest] = match;
      const encoded = `${scheme}${encodeURIComponent(decodeURIComponentSafe(user))}:${encodeURIComponent(decodeURIComponentSafe(pass))}@${rest}`;
      try {
        new URL(encoded);
        return encoded;
      } catch {
        // Fall through to fallback
      }
    }

    console.error('Invalid DATABASE_URL format; using fallback connection string.');
    return FALLBACK_DB_URL;
  }
}

function warnIfNotSupabasePooler(connectionString: string): void {
  if (warnedDirectSupabaseUrl) return;
  try {
    const parsed = new URL(connectionString);
    const isSupabaseDirectHost =
      parsed.hostname.endsWith('.supabase.co') ||
      parsed.hostname.endsWith('.supabase.com');
    const isPoolerHost = parsed.hostname.includes('pooler.');
    const port = parsed.port || '5432';

    if (isSupabaseDirectHost && !isPoolerHost && port === '5432') {
      warnedDirectSupabaseUrl = true;
      console.warn(
        'DATABASE_URL appears to use a direct Supabase PostgreSQL connection (:5432). For Cloudflare Workers, use the Supabase Transaction Pooler URL (port 6543, pooler.supabase.com).'
      );
    }
  } catch {
    // Ignore parse errors; getSafeConnectionString handles fallbacks
  }
}

function createDrizzleInstance(isWorkers: boolean): Database {
  const connectionString = getSafeConnectionString();
  warnIfNotSupabasePooler(connectionString);

  const options: postgres.Options<Record<string, postgres.PostgresType>> = isWorkers
    ? {
        // Disable prepared statements for Supabase Transaction Pooler / PgBouncer
        prepare: false,
        // Keep Worker sockets strictly short-lived and bounded per request
        max: 3,
        idle_timeout: 2,
        max_lifetime: 30,
        connect_timeout: 10,
      }
    : {
        prepare: false,
        max: process.env.NODE_ENV === 'production' ? 3 : 5,
        idle_timeout: 20,
      };

  try {
    const client = postgres(connectionString, options);
    return drizzle(client, { schema });
  } catch (error) {
    console.error('Failed to initialize postgres client with DATABASE_URL; using fallback:', error);
    const fallbackClient = postgres(FALLBACK_DB_URL, options);
    return drizzle(fallbackClient, { schema });
  }
}

function isCloudflareWorkersRuntime(): boolean {
  return typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
}

// Per-request cache inside Cloudflare Workers (keyed by OpenNext's per-request ExecutionContext)
const workerRequestDbCache = new WeakMap<object, Database>();
let nodeDbInstance: Database | undefined;

function getDb(): Database {
  if (isCloudflareWorkersRuntime()) {
    const cfContext = (globalThis as Record<symbol, unknown>)[CLOUDFLARE_CONTEXT_SYMBOL] as
      | { ctx?: object }
      | undefined;

    if (cfContext?.ctx && typeof cfContext.ctx === 'object') {
      const existing = workerRequestDbCache.get(cfContext.ctx);
      if (existing) {
        return existing;
      }
      const created = createDrizzleInstance(true);
      workerRequestDbCache.set(cfContext.ctx, created);
      return created;
    }

    // Fallback outside request ALS: never store TCP sockets globally across Worker requests
    return createDrizzleInstance(true);
  }

  // Node.js runtime (local `next dev`, `next build`, or Vercel serverless)
  if (process.env.NODE_ENV === 'production') {
    nodeDbInstance ??= createDrizzleInstance(false);
    return nodeDbInstance;
  }

  const globalForDb = globalThis as { drizzleDb?: Database };
  globalForDb.drizzleDb ??= createDrizzleInstance(false);
  return globalForDb.drizzleDb;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export * as schema from '../db/schema';
