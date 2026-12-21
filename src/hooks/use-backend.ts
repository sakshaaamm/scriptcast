import { useAuth } from '@clerk/expo';
import { useCallback, useMemo } from 'react';

import { callFunction, type FunctionName } from '@/lib/api';
import { createSupabase } from '@/lib/supabase';

// One Supabase client per signed-in session. getToken returns a fresh Clerk token,
// refreshed by Clerk before it expires.
export function useSupabase() {
  const { getToken } = useAuth();
  return useMemo(() => createSupabase(() => getToken()), [getToken]);
}

// Calls an Edge Function as the signed-in user
export function useApi() {
  const { getToken } = useAuth();
  return useCallback(
    async <T,>(name: FunctionName, body: object) => callFunction<T>(name, body, await getToken()),
    [getToken],
  );
}