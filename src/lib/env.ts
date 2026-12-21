// Public configuration, inlined by Expo at build time. These values are safe to ship:
// row-level security protects the data, and the OpenRouter key never leaves the server.
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!clerkPublishableKey || !supabaseUrl || !supabaseKey) {
  throw new Error('Missing app configuration. Copy .env.example to .env and fill in the EXPO_PUBLIC_ values.');
}

export const env = { clerkPublishableKey, supabaseUrl, supabaseKey };

export const GITHUB_URL = 'https://github.com/sakshaaamm/scriptcast';

// Mirrors the Edge Function defaults, for the usage meter in Account
export const DAILY_LIMITS = { chat: 30, speech: 15 };