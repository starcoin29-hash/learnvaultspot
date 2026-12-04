import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../db/schema';

const FALLBACK_DB_URL = 'postgresql://postgres:postgres@localhost:5432/postgres';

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

function createPostgresClient(): postgres.Sql {
  const connectionString = getSafeConnectionString();
  try {
    return postgres(connectionString, { prepare: false });
  } catch (error) {
    console.error('Failed to initialize postgres client with DATABASE_URL; using fallback:', error);
    return postgres(FALLBACK_DB_URL, { prepare: false });
  }
}

// For serverless environments, we reuse a single connection client
let client: postgres.Sql;

if (process.env.NODE_ENV === 'production') {
  client = createPostgresClient();
} else {
  // Prevent hot-reloading from creating multiple connection pools
  if (!(global as any).postgresClient) {
    (global as any).postgresClient = createPostgresClient();
  }
  client = (global as any).postgresClient;
}

export const db = drizzle(client, { schema });
export * as schema from '../db/schema';
