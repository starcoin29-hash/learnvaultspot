import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvVar(val: string | undefined): string {
  if (!val) return '';
  return val.replace(/^['"]|['"]$/g, '').trim();
}

function getValidSupabaseUrl(raw: string): string {
  if (!raw || !/^https?:\/\//i.test(raw)) {
    return 'https://placeholder.supabase.co';
  }
  try {
    new URL(raw);
    return raw;
  } catch {
    return 'https://placeholder.supabase.co';
  }
}

export function isSupabaseStorageConfigured(): boolean {
  const supabaseUrlRaw = cleanEnvVar(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseServiceKeyRaw = cleanEnvVar(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return Boolean(
    supabaseUrlRaw &&
      supabaseUrlRaw.startsWith('http') &&
      !supabaseUrlRaw.includes('your-supabase-project') &&
      supabaseServiceKeyRaw &&
      supabaseServiceKeyRaw !== 'placeholder-service-key'
  );
}

let cachedSupabaseAdmin: SupabaseClient | null = null;
let cachedSupabaseAdminKey = '';

// Lazily initializes Admin Supabase client at request time so runtime Worker secrets are respected.
// Required only as a read-only fallback for legacy PDFs still stored in Supabase Storage.
export function getSupabaseAdmin(): SupabaseClient {
  const supabaseUrl = getValidSupabaseUrl(cleanEnvVar(process.env.NEXT_PUBLIC_SUPABASE_URL));
  const supabaseServiceKey =
    cleanEnvVar(process.env.SUPABASE_SERVICE_ROLE_KEY) || 'placeholder-service-key';
  const cacheSignature = `${supabaseUrl}:${supabaseServiceKey}`;

  if (!cachedSupabaseAdmin || cachedSupabaseAdminKey !== cacheSignature) {
    cachedSupabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedSupabaseAdminKey = cacheSignature;
  }

  return cachedSupabaseAdmin;
}
