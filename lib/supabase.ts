import { createClient } from '@supabase/supabase-js';

function cleanEnvVar(val: string | undefined): string {
  if (!val) return '';
  return val.replace(/^['"]|['"]$/g, '').trim();
}

const supabaseUrlRaw = cleanEnvVar(process.env.NEXT_PUBLIC_SUPABASE_URL);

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

// Ensure we have a valid absolute URL format for createClient to avoid crash at module evaluation
const supabaseUrl = getValidSupabaseUrl(supabaseUrlRaw);

const supabaseAnonKey = cleanEnvVar(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) || 'placeholder-anon-key';
const supabaseServiceKeyRaw = cleanEnvVar(process.env.SUPABASE_SERVICE_ROLE_KEY);
const supabaseServiceKey = supabaseServiceKeyRaw || 'placeholder-service-key';

export const isSupabaseStorageConfigured = Boolean(
  supabaseUrlRaw &&
    supabaseUrlRaw.startsWith('http') &&
    !supabaseUrlRaw.includes('your-supabase-project') &&
    supabaseServiceKeyRaw &&
    supabaseServiceKeyRaw !== 'placeholder-service-key'
);

// Public Supabase client for client-side or general server-side public storage access
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin Supabase client using the Service Role Key
// Required for accessing private buckets (e.g., retrieving PDFs for watermarking)
// This must NEVER be imported or used on the client-side.
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});
