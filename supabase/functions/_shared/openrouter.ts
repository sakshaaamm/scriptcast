// The only place that talks to OpenRouter. The API key lives in Edge Function secrets,
// never in the app bundle. Models are fixed here so a caller can't choose an expensive one.
import { HttpError } from "./http.ts";

const BASE_URL = "https://openrouter.ai/api/v1";

const CHAT_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "nvidia/nemotron-3.5-lightning:free",
  "z-ai/glm-5.3:free",
  "openrouter/free",
];

const SPEECH_MODELS = ["fish-audio/s3-pro:free", "fish-audio/s2.1-pro-free:free"];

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
  if (dailyCap) return new HttpError(429, "OpenRouter's free daily quota is used up. Please try again tomorrow.");
  if (response.status === 429 || response.status === 503) {
    return new HttpError(503, "The free AI models are busy right now. Try again in a moment.");
  }
  return new HttpError(response.status, detail?.message ?? `OpenRouter returned ${response.status}.`);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function createChatCompletion({
  messages,
  tools,
  timeoutMs = 45_000,
}: {
  messages: ChatMessage[];
  tools: object[];
  timeoutMs?: number;
}) {
  let lastError: unknown;

  // Free models are often busy. Two quick retries, then let the caller show the error.
  for (let attempt = 0; attempt < 3; attempt++) {
    let response: Response;
    try {
      response = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey()}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://scriptcast.expo.app",
          "X-OpenRouter-Title": "ScriptCast",
        },
        body: JSON.stringify({
          models: CHAT_MODELS,
          messages,
          tools,
          max_tokens: 4096,
          temperature: 0.8,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new HttpError(504, "The writing model took too long to answer. Try again.");
    }

    if (response.ok) {
      const data = await response.json();
      const message = data.choices?.[0]?.message;
      if (!message) throw new HttpError(502, "The model returned an empty reply. Try again.");
      return {
        // Reasoning stays private; only fields the next request needs are returned.
        message: {
          role: "assistant" as const,
          content: message.content ?? null,
          tool_calls: message.tool_calls,
        },
        model: String(data.model ?? "free-model"),
        promptTokens: Number(data.usage?.prompt_tokens ?? 0),
        cost: Number(data.usage?.cost ?? 0),
      };
    }

    lastError = await errorFrom(response);
    const retryable = response.status === 429 || response.status === 503;
    if (!retryable || attempt === 2) break;
    await wait(1000 * 2 ** attempt);
  }

  throw lastError;
}

export type VoiceReference = { data: string; format: string };
export type SpeechTurn = { text: string; voice: string };

export async function createSpeech({
  input,
  voice,
  reference,
  speed = 1,
}: {
  input: string | SpeechTurn[];
  voice?: string;
  reference?: VoiceReference;
  speed?: number;
}) {
  let lastError: unknown;

  for (const model of SPEECH_MODELS) {
    const response = await fetch(`${BASE_URL}/audio/speech`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey()}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://scriptcast.expo.app",
        "X-OpenRouter-Title": "ScriptCast",
      },
      body: JSON.stringify({
        model,
        input,
        voice: reference ? undefined : voice,
        input_references: reference
          ? [{ type: "input_audio", input_audio: { data: `data:audio/${reference.format};base64,${reference.data}` } }]
          : undefined,
        speed,
        response_format: "mp3",
      }),
      signal: AbortSignal.timeout(110_000),
    });

    if (response.ok) return { audio: await response.arrayBuffer(), model };
    lastError = await errorFrom(response);
    // A missing or busy model can fall through to the next free route.
    if (![404, 429, 503].includes(response.status)) break;
  }

  throw lastError;
}