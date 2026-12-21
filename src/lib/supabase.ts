import { createClient } from '@supabase/supabase-js';

import { env } from './env';

// Supabase trusts Clerk as a third-party auth provider. Each request carries a fresh Clerk
// session token, and row-level security reads the user id from its `sub` claim.
export function createSupabase(getToken: () => Promise<string | null>) {
  return createClient(env.supabaseUrl, env.supabaseKey, { accessToken: getToken });
}

export type Supabase = ReturnType<typeof createSupabase>;