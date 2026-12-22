import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let istemci: SupabaseClient<any, any, any> | undefined

/** Süreç başına tek istemci: oturum taşımaz, her çağrıda yeniden kurmak yalnız işlemci harcar. */
export function createServiceClient() {
  return (istemci ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }))
}
