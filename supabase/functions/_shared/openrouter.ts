// The only code that talks to OpenRouter. The API key is an Edge Function secret and never
// reaches the app. Models are fixed here, so a caller can't switch to a paid one.
import { HttpError } from "./http.ts";

const BASE_URL = "https://openrouter.ai/api/v1";

// OpenRouter tries these in order when one is busy (it accepts at most three). All are free and
// support tool calling; openrouter/free picks any free model that's available.
const CHAT_MODELS = ["nvidia/nemotron-3-ultra-550b-a55b:free", "nvidia/nemotron-3.5-lightning:free", "openrouter/free"];

// Free Fish Audio routes. Both take Fish library voice ids, a reference clip for cloning,
// and a list of turns for two speakers.
const SPEECH_MODELS = ["fish-audio/s3-pro:free", "fish-audio/s2.1-pro-free:free"];

const ATTRIBUTION = {
  "HTTP-Referer": "https://scriptcast.expo.app",
  "X-OpenRouter-Title": "ScriptCast",
};

export type ToolCall = {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
};

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

function apiKey() {
  const key = Deno.env.get("OPENROUTER_API_KEY");
  if (!key) throw new Error("Set OPENROUTER_API_KEY in the Edge Function secrets.");
  return key;
}

async function errorFrom(response: Response) {
  const body = await response.json().catch(() => null);
  const detail = body?.error;
  const dailyCap =
    (response.status === 429 && response.headers.get("X-RateLimit-Remaining") === "0") ||
    detail?.metadata?.limit_source === "openrouter_free_tier_daily";
  if (dailyCap) return new HttpError(429, "OpenRouter's free daily quota is used up. It resets at midnight UTC.");
  if (response.status === 401) return new HttpError(502, "The server's OpenRouter key is invalid.");
  if (response.status === 429 || response.status === 503) {
    return new HttpError(503, "The free AI models are busy right now. Try again in a minute.");
  }
  const message = typeof detail?.message === "string" ? detail.message : `OpenRouter returned ${response.status}.`;
  return new HttpError(502, message);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// OpenRouter counts every attempt against the free daily limit, so each retry reserves one
// more request through onRetry (the caller reserves the first).
export async function createChatCompletion({
  messages,
  tools,
  timeoutMs,
  onRetry,
}: {
  messages: ChatMessage[];
  tools: object[];
  timeoutMs: number;
  onRetry: () => Promise<void>;
}) {
  let lastError: unknown = new HttpError(503, "The free AI models are busy right now.");
  const deadline = Date.now() + timeoutMs;

  // Free models are often busy: two short retries, then report the error
  for (let attempt = 0; attempt < 3; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining < 3000) break;
    if (attempt > 0) await onRetry();

    let response: Response;
    try {
      response = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json", ...ATTRIBUTION },
        body: JSON.stringify({ models: CHAT_MODELS, messages, tools, max_tokens: 4096 }),
        signal: AbortSignal.timeout(remaining),
      });
    } catch {
      throw new HttpError(504, "The writing model took too long to answer. Try again.");
    }

    if (response.ok) {
      const data = await response.json();
      const message = data.choices?.[0]?.message;
      if (!message) throw new HttpError(502, "The model returned an empty reply. Try again.");
      return {
        // The model's private reasoning isn't sent back on the next step
        message: { role: "assistant" as const, content: message.content ?? null, tool_calls: message.tool_calls },
        model: String(data.model ?? "free model"),
        promptTokens: Number(data.usage?.prompt_tokens ?? 0),
      };
    }

    lastError = await errorFrom(response);
    if (response.status !== 429 && response.status !== 503) break;
    if (response.headers.get("X-RateLimit-Remaining") === "0") break;
    await wait(1000 * 2 ** attempt);
  }

  throw lastError;
}

export type VoiceReference = { data: string; format: string };
export type SpeechTurn = { text: string; voice: string };

const MIME_BY_EXTENSION: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  webm: "audio/webm",
  ogg: "audio/ogg",
};

export async function createSpeech({
  input,
  voice,
  reference,
  speed = 1,
  onRetry,
}: {
  input: string | SpeechTurn[];
  voice?: string;
  reference?: VoiceReference;
  speed?: number;
  // Reserves one more request before trying the second free route
  onRetry: () => Promise<void>;
}) {
  let lastError: unknown = new HttpError(503, "The free voice models are busy right now.");

  for (const [index, model] of SPEECH_MODELS.entries()) {
    if (index > 0) await onRetry();
    let response: Response;
    try {
      response = await fetch(`${BASE_URL}/audio/speech`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json", ...ATTRIBUTION },
        body: JSON.stringify({
          model,
          input,
          // A cloned voice is the reference clip, so no voice id is sent with it
          voice: reference ? undefined : voice,
          input_references: reference
            ? [
                {
                  type: "input_audio",
                  input_audio: {
                    data: `data:${MIME_BY_EXTENSION[reference.format] ?? "audio/mpeg"};base64,${reference.data}`,
                  },
                },
              ]
            : undefined,
          speed,
          // The default is raw PCM, which browsers and phones can't play as a file
          response_format: "mp3",
        }),
        signal: AbortSignal.timeout(100_000),
      });
    } catch {
      lastError = new HttpError(504, "The voice model took too long. Try again.");
      continue;
    }

    if (response.ok) return { audio: await response.arrayBuffer(), model };

    lastError = await errorFrom(response);
    // A bad key or a used-up daily quota won't work on the other route either
    if (response.status === 401 || response.status === 402 || response.headers.get("X-RateLimit-Remaining") === "0") {
      break;
    }
  }

  throw lastError;
}