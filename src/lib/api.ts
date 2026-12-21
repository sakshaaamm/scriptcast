import { env } from './env';

export type FunctionName = 'studio-agent' | 'generate-voiceover' | 'voice-preview';

// Calls one of the Supabase Edge Functions with the user's Clerk session token.
// The functions return { error } with a readable message when something goes wrong.
export async function callFunction<T>(name: FunctionName, body: object, token: string | null): Promise<T> {
  if (!token) throw new Error('Your session has expired. Sign in again.');

  let response: Response;
  try {
    response = await fetch(`${env.supabaseUrl}/functions/v1/${name}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Couldn't reach the server. Check your connection and try again.");
  }

  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !data) {
    throw new Error(data?.error ?? `The server returned an error (${response.status}).`);
  }
  return data;
}