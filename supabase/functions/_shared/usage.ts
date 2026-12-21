// OpenRouter's free tier allows 50 requests a day for the whole OpenRouter account, shared by
// everyone using the demo. Requests are reserved before they're sent, in one atomic database
// call, so the demo stops cleanly instead of failing halfway through a recording.
import { adminDb } from "./auth.ts";
import { HttpError } from "./http.ts";

const limits = {
  // Below the 50 a day OpenRouter allows, leaving room for anything else on the same account
  global: Number(Deno.env.get("DAILY_GLOBAL_REQUEST_LIMIT") ?? 40),
  CHAT: Number(Deno.env.get("DAILY_USER_CHAT_LIMIT") ?? 30),
  SPEECH: Number(Deno.env.get("DAILY_USER_SPEECH_LIMIT") ?? 15),
};

export type UsageKind = "CHAT" | "SPEECH";

export async function reserveRequests(userId: string, kind: UsageKind, amount = 1) {
  const { data, error } = await adminDb().rpc("consume_usage", {
    p_user_id: userId,
    p_kind: kind,
    p_amount: amount,
    p_user_limit: limits[kind],
    p_global_limit: limits.global,
  });
  if (error) throw new Error(`Couldn't check today's usage: ${error.message}`);

  if (data === "global_limit") {
    throw new HttpError(429, "The demo has used today's free AI requests. They reset at midnight UTC.");
  }
  if (data === "user_limit") {
    const noun = kind === "CHAT" ? "writing" : "recording";
    throw new HttpError(
      429,
      amount > 1
        ? `This needs ${amount} recording requests, which is more than you have left today. Try a shorter dialogue or library voices.`
        : `You've reached today's free ${noun} limit. It resets at midnight UTC.`,
    );
  }
}