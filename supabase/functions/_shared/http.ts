// Shared HTTP helpers. Every response, including errors, is readable by the app on web and native.
export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function handleCors(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  return null;
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function audio(bytes: ArrayBuffer, model: string) {
  return new Response(bytes, {
    headers: {
      ...corsHeaders,
      "Content-Type": "audio/mpeg",
      "Content-Length": String(bytes.byteLength),
      "X-Model": model,
    },
  });
}

export function messageFor(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

export function statusFor(error: unknown) {
  return error instanceof HttpError ? error.status : 500;
}