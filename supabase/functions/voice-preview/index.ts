// A fixed sample line in a library voice, or in the user's cloned voice.
// Clone previews are stored next to the sample so the Voices screen can replay them.
import { Buffer } from "node:buffer";
import { handleCors, HttpError, audio, json, messageFor, statusFor } from "../_shared/http.ts";
import { requireUser } from "../_shared/auth.ts";
import { createSpeech } from "../_shared/openrouter.ts";
import { LIBRARY_VOICE_IDS, PREVIEW_LINE } from "../_shared/voices.ts";
import { consumeUsage, updateUsage } from "../_shared/usage.ts";

Deno.serve(async (request) => {
  const cors = handleCors(request);
  if (cors) return cors;

  try {
    if (request.method !== "POST") throw new HttpError(405, "Use POST.");
    const { userId, db } = await requireUser(request);
    const body = await request.json().catch(() => null);
    const libraryVoice = String(body?.voice ?? "");
    const cloneId = String(body?.cloneId ?? "");

    let input: Parameters<typeof createSpeech>[0];

    if (cloneId) {
      const { data: clone, error } = await db.from("voices").select("*").eq("id", cloneId).single();
      if (error || !clone) throw new HttpError(404, "That cloned voice doesn't exist.");
      if (!clone.sample_path) throw new HttpError(400, "Record a voice sample first.");

      const { data: file, error: downloadError } = await db.storage.from("audio").download(clone.sample_path);
      if (downloadError || !file) throw new Error("Couldn't load the voice sample.");
      const format = clone.sample_path.split(".").pop()?.toLowerCase() ?? "m4a";

      input = {
        input: PREVIEW_LINE,
        reference: { data: Buffer.from(await file.arrayBuffer()).toString("base64"), format },
      };
    } else {
      if (!LIBRARY_VOICE_IDS.has(libraryVoice)) throw new HttpError(400, "Pick a voice from the library.");
      input = { input: PREVIEW_LINE, voice: libraryVoice };
    }

    const usageId = await consumeUsage(userId, "SPEECH");
    const result = await createSpeech(input);
    await updateUsage(usageId, result.model, 0);

    if (cloneId) {
      const path = `${userId}/voices/${cloneId}/preview.mp3`;
      const { error: uploadError } = await db.storage.from("audio").upload(path, result.audio, {
        contentType: "audio/mpeg",
        upsert: true,
      });
      if (!uploadError) await db.from("voices").update({ preview_path: path }).eq("id", cloneId);
    }

    return audio(result.audio, result.model);
  } catch (error) {
    return json({ error: messageFor(error) }, statusFor(error));
  }
});