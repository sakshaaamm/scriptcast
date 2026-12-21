// Every function starts here. The platform's Supabase-only JWT check is turned off for these
// functions, so this check is what keeps the public internet away from the OpenRouter key.
// The Clerk session token's signature is verified against Clerk's public keys (JWKS), and its
// issuer must be this app's Clerk instance.
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.3";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.120.1";
import { HttpError } from "./http.ts";

const issuer = Deno.env.get("CLERK_ISSUER");
if (!issuer) throw new Error("Set CLERK_ISSUER in the Edge Function secrets.");
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

export async function requireUser(request: Request): Promise<string> {
  const header = request.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Sign in to use ScriptCast.");

  try {
    // Clerk session tokens last 60 seconds and are refreshed by the app before each call.
    const { payload } = await jwtVerify(token, jwks, { issuer, clockTolerance: 5 });
    if (!payload.sub) throw new Error("missing sub");
    return payload.sub;
  } catch {
    throw new HttpError(401, "Your session has expired. Sign in again.");
  }
}

function serviceKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  return keys.default as string;
}

let admin: SupabaseClient | null = null;

// The service role bypasses row-level security, so every query that uses it must filter by
// the verified user id, and any storage path it reads must start with that id.
export function adminDb() {
  admin ??= createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

export function assertOwnPath(userId: string, path: string | null | undefined) {
  if (!path || !path.startsWith(`${userId}/`) || path.includes("..")) {
    throw new HttpError(403, "That file doesn't belong to you.");
  }
  return path;
}