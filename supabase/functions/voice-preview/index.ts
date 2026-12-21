// A short sample of a voice. Library voices sound the same for everyone, so each one is
// generated once and cached in the public "previews" bucket. A clone's preview is generated
// when it's created and stored next to its sample.
import { Buffer } from "node:buffer";
import { adminDb, assertOwnPath, requireUser } from "../_shared/auth.ts";
import { HttpError, json, readJson, serve } from "../_shared/http.ts";
import { createSpeech } from "../_shared/openrouter.ts";
import { reserveRequests } from "../_shared/usage.ts";
import { CLONE_PREVIEW_LINE, LIBRARY_PREVIEW_LINE, LIBRARY_VOICE_IDS } from "../_shared/voices.ts";

async function libraryPreview(userId: string, voiceId: string) {
  if (!LIBRARY_VOICE_IDS.has(voiceId)) throw new HttpError(400, "Pick a voice from the library.");
  const bucket = adminDb().storage.from("previews");
  const path = `library/${voiceId}.mp3`;
  const url = bucket.getPublicUrl(path).data.publicUrl;

  const { data: cached } = await bucket.list("library", { search: `${voiceId}.mp3`, limit: 1 });
  if (cached?.some((file) => file.name === `${voiceId}.mp3`)) return url;

  await reserveRequests(userId, "SPEECH");
  const { audio } = await createSpeech({
    input: LIBRARY_PREVIEW_LINE,
    voice: voiceId,
    onRetry: () => reserveRequests(userId, "SPEECH"),
  });
  const { error } = await bucket.upload(path, audio, { contentType: "audio/mpeg", upsert: true });
  if (error) throw new Error(`Couldn't cache the preview: ${error.message}`);
  return url;
}

async function clonePreview(userId: string, cloneId: string) {
  const db = adminDb();
  const { data: clone } = await db
    .from("voices")
    .select("id, sample_path, preview_path")
    .eq("id", cloneId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!clone) throw new HttpError(404, "That voice doesn't exist.");

  const audioBucket = db.storage.from("audio");
  let previewPath = clone.preview_path as string | null;

  if (!previewPath) {
    const samplePath = assertOwnPath(userId, clone.sample_path as string | null);
    const { data: sample, error: downloadError } = await audioBucket.download(samplePath);
    if (downloadError || !sample) throw new HttpError(500, "Couldn't load your voice sample.");

    await reserveRequests(userId, "SPEECH");
    const { audio } = await createSpeech({
      input: CLONE_PREVIEW_LINE,
      reference: {
        data: Buffer.from(await sample.arrayBuffer()).toString("base64"),
        format: samplePath.split(".").pop()!.toLowerCase(),
      },
      onRetry: () => reserveRequests(userId, "SPEECH"),
    });

    previewPath = `${userId}/voices/${cloneId}/preview.mp3`;
    const { error: uploadError } = await audioBucket.upload(previewPath, audio, {
      contentType: "audio/mpeg",
      upsert: true,
    });
    if (uploadError) throw new Error(`Couldn't store the preview: ${uploadError.message}`);
    await db.from("voices").update({ preview_path: previewPath }).eq("id", cloneId).eq("user_id", userId);
  }

  const { data: signed, error } = await audioBucket.createSignedUrl(assertOwnPath(userId, previewPath), 60 * 60);
  if (error || !signed) throw new Error("Couldn't open the preview.");
  return signed.signedUrl;
}

serve(async (request) => {
  const userId = await requireUser(request);
  const body = await readJson(request);
  const cloneId = typeof body.cloneId === "string" ? body.cloneId : "";
  const voiceId = typeof body.voice === "string" ? body.voice : "";

  const url = cloneId ? await clonePreview(userId, cloneId) : await libraryPreview(userId, voiceId);
  return json({ url });
});