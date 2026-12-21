import { createClient } from '@supabase/supabase-js'

// Vite only exposes variables prefixed with VITE_ to browser code.
// Support both current Supabase publishable keys and legacy anon-key naming.
const env = import.meta.env as Record<string, string | undefined>
const url = env.VITE_SUPABASE_URL || env.VITE_PUBLIC_SUPABASE_URL
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_KEY

export const supabaseConfigIssue = !url
  ? 'Missing VITE_SUPABASE_URL'
  : !key
    ? 'Missing VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)'
    : null

export const isSupabaseConfigured = !supabaseConfigIssue
export const supabase = isSupabaseConfigured
  ? createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null
