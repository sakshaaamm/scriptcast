// Verify the Clerk session token on every request. The platform's Supabase-only JWT check
// is disabled for these functions, so this is the only thing standing between the public
// internet and the OpenRouter key. The signature is checked against Clerk's public JWKS,
// and the issuer must be this app's Clerk instance.
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.120.1";
import { HttpError } from "./http.ts";

const issuer = Deno.env.get("CLERK_ISSUER");
if (!issuer) throw new Error("Set CLERK_ISSUER in the Edge Function secrets.");
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;

// Supabase's legacy anon key is public and works with third-party auth. The newer
// publishable-key dictionary is used if the legacy keys are ever retired.
function publicKey() {
  const legacy = Deno.env.get("SUPABASE_ANON_KEY");
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
  return keys.default as string;
}

function serviceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  return keys.default as string;
}

export type Caller = {
  userId: string;
  token: string;
  // Queries made with this client run as the signed-in user, so Postgres RLS applies.
  db: SupabaseClient;
};

export async function requireUser(request: Request): Promise<Caller> {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Sign in to use ScriptCast.");

  let userId: string | undefined;
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer });
    userId = payload.sub;
  } catch {
    throw new HttpError(401, "Your session has expired. Sign in again.");
  }
  if (!userId) throw new HttpError(401, "Your session has no user id. Sign in again.");

  const db = createClient(supabaseUrl, publicKey(), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return { userId, token, db };
}

// Only used for usage accounting, which users must not be able to write themselves.
export function serviceDb() {
  return createClient(supabaseUrl, serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}