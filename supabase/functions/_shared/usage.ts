// OpenRouter's free tier is shared by everyone using the demo. Count each request
// before it is sent, and stop when the daily budget is spent.
import { HttpError } from "./http.ts";
import { serviceDb } from "./auth.ts";

const GLOBAL_DAILY_LIMIT = Number(Deno.env.get("DAILY_GLOBAL_REQUEST_LIMIT") ?? 45);
const USER_DAILY_LIMITS = {
  CHAT: Number(Deno.env.get("DAILY_USER_CHAT_LIMIT") ?? 30),
  SPEECH: Number(Deno.env.get("DAILY_USER_SPEECH_LIMIT") ?? 15),
} as const;

export type UsageKind = keyof typeof USER_DAILY_LIMITS;

function startOfUtcDay() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

export async function consumeUsage(userId: string, kind: UsageKind, model?: string) {
  const db = serviceDb();
  const since = startOfUtcDay();

  const [global, personal] = await Promise.all([
    db.from("usage_events").select("id", { count: "exact", head: true }).gte("created_at", since),
    db
      .from("usage_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("kind", kind)
      .gte("created_at", since),
  ]);

  if ((global.count ?? 0) >= GLOBAL_DAILY_LIMIT) {
    throw new HttpError(429, "The demo has used up today's free AI requests. Please try again tomorrow.");
  }
  if ((personal.count ?? 0) >= USER_DAILY_LIMITS[kind]) {
    const noun = kind === "CHAT" ? "writing" : "recording";
    throw new HttpError(429, `You've reached today's free ${noun} limit. Please try again tomorrow.`);
  }

  const { data, error } = await db
    .from("usage_events")
    .insert({ user_id: userId, kind, model: model ?? null })
    .select("id")
    .single();
  if (error) throw new Error(`Couldn't record usage: ${error.message}`);
  return data.id as number;
}

// Fill in the model and cost once the provider has answered.
export async function updateUsage(id: number, model: string, costUsd: number) {
  const { error } = await serviceDb().from("usage_events").update({ model, cost_usd: costUsd }).eq("id", id);
  if (error) console.error("Couldn't update usage:", error.message);
}