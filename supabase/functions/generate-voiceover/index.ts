// Records a project's script into an MP3 in the chosen voices. The app only names the voices;
// this function reads the script and the voice samples itself, reserves the requests it needs,
// and writes the MP3 into the user's private folder.
import { Buffer } from "node:buffer";
import { adminDb, assertOwnPath, requireUser } from "../_shared/auth.ts";
import { HttpError, json, readJson, serve } from "../_shared/http.ts";
import { createSpeech, type VoiceReference } from "../_shared/openrouter.ts";
import { parseDialogue, type DialogueTurn } from "../_shared/script.ts";
import { reserveRequests } from "../_shared/usage.ts";
import { LIBRARY_VOICE_IDS, MAX_CLONED_DIALOGUE_LINES } from "../_shared/voices.ts";

// Fish returns 128 kbps MP3, so the byte length gives the duration
const MP3_BYTES_PER_SECOND = 128_000 / 8;

// Fish's MP3s are bare MPEG frames, so clips join by putting their bytes one after another.
// Silent frames (MPEG-1 Layer III, 128 kbps, 44.1 kHz) put a real pause between speakers.
function silence(seconds: number) {
  const frameBytes = 417;
  const frames = Math.round((seconds * 44_100) / 1152);
  const bytes = new Uint8Array(frameBytes * frames);
  for (let frame = 0; frame < frames; frame++) bytes.set([0xff, 0xfb, 0x90, 0xc4], frame * frameBytes);
  return bytes;
}

function joinClips(clips: ArrayBuffer[]) {
  const pause = silence(0.5);
  const parts = clips.flatMap((clip, index) => (index ? [pause, new Uint8Array(clip)] : [new Uint8Array(clip)]));
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.byteLength;
  }
  return joined.buffer;
}

// Runs jobs with at most `limit` in flight, keeping results in order
async function mapLimited<T, R>(items: T[], limit: number, job: (item: T) => Promise<R>) {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await job(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

serve(async (request) => {
  const userId = await requireUser(request);
  const body = await readJson(request);
  const projectId = String(body.projectId ?? "");
  const voice = String(body.voice ?? "");
  const guestVoice = String(body.guestVoice ?? "");
  const speed = Math.min(1.5, Math.max(0.75, Number(body.speed ?? 1) || 1));
  if (!projectId || !voice) throw new HttpError(400, "Choose a voice to record with.");

  const db = adminDb();
  const { data: project } = await db
    .from("projects")
    .select("id, title, script, speakers, turns")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!project) throw new HttpError(404, "That project doesn't exist.");
  if (!project.script?.trim()) throw new HttpError(400, "Write a script before recording it.");

  const dialogue = project.speakers === 2;
  if (dialogue && !guestVoice) throw new HttpError(400, "Choose a voice for the guest.");

  // A voice is either a library voice or one of this user's clones
  const voiceIds = [...new Set(dialogue ? [voice, guestVoice] : [voice])];
  const cloneIds = voiceIds.filter((id) => !LIBRARY_VOICE_IDS.has(id));
  const { data: clones } = cloneIds.length
    ? await db.from("voices").select("id, name, sample_path").in("id", cloneIds).eq("user_id", userId)
    : { data: [] };
  const cloneById = new Map((clones ?? []).map((clone) => [clone.id as string, clone]));
  for (const id of cloneIds) {
    if (!cloneById.has(id)) throw new HttpError(400, "One of those voices was deleted. Pick another one.");
  }

  const turns: DialogueTurn[] | null = dialogue
    ? ((project.turns as DialogueTurn[] | null) ?? parseDialogue(project.script))
    : null;
  if (turns && !turns.length) throw new HttpError(400, "The dialogue has no lines to record.");

  // Library voices record in one request, even as a dialogue. Fish won't take a reference
  // clip inside a multi-speaker request, so a dialogue with a clone takes one per line.
  const perLine = dialogue && cloneIds.length > 0;
  if (perLine && turns!.length > MAX_CLONED_DIALOGUE_LINES) {
    throw new HttpError(
      400,
      `Dialogues with a cloned voice can have up to ${MAX_CLONED_DIALOGUE_LINES} lines. Ask the writer for a shorter one, or use two library voices.`,
    );
  }
  await reserveRequests(userId, "SPEECH", perLine ? turns!.length : 1);

  const { data: generation, error: insertError } = await db
    .from("generations")
    .insert({
      user_id: userId,
      project_id: project.id,
      voice,
      guest_voice: dialogue ? guestVoice : null,
      script: project.script,
      turns,
      speed,
      status: "RUNNING",
    })
    .select("*")
    .single();
  if (insertError || !generation) throw new Error(`Couldn't start the recording: ${insertError?.message}`);

  try {
    const references = new Map<string, Promise<VoiceReference>>();
    const referenceFor = (cloneId: string) => {
      if (!references.has(cloneId)) {
        references.set(
          cloneId,
          (async () => {
            const clone = cloneById.get(cloneId)!;
            const path = assertOwnPath(userId, clone.sample_path as string | null);
            const { data: file, error } = await db.storage.from("audio").download(path);
            if (error || !file) throw new HttpError(500, `Couldn't load the voice "${clone.name}".`);
            return {
              data: Buffer.from(await file.arrayBuffer()).toString("base64"),
              format: path.split(".").pop()!.toLowerCase(),
            };
          })(),
        );
      }
      return references.get(cloneId)!;
    };

    const speakAs = async (voiceId: string, text: string) => {
      const library = LIBRARY_VOICE_IDS.has(voiceId);
      return createSpeech({
        input: text,
        voice: library ? voiceId : undefined,
        reference: library ? undefined : await referenceFor(voiceId),
        speed,
        onRetry: () => reserveRequests(userId, "SPEECH"),
      });
    };

    let audio: ArrayBuffer;
    let model: string;

    if (!dialogue) {
      ({ audio, model } = await speakAs(voice, project.script));
    } else if (!perLine) {
      ({ audio, model } = await createSpeech({
        input: turns!.map((turn) => ({ text: turn.text, voice: turn.speaker === "Guest" ? guestVoice : voice })),
        speed,
        onRetry: () => reserveRequests(userId, "SPEECH"),
      }));
    } else {
      const results = await mapLimited(turns!, 3, (turn) =>
        speakAs(turn.speaker === "Guest" ? guestVoice : voice, turn.text),
      );
      audio = joinClips(results.map((result) => result.audio));
      model = results[0].model;
    }

    if (audio.byteLength < 1000) throw new HttpError(502, "The voice model returned an empty recording. Try again.");

    const audioPath = `${userId}/${generation.id}.mp3`;
    const { error: uploadError } = await db.storage
      .from("audio")
      .upload(audioPath, audio, { contentType: "audio/mpeg", upsert: true });
    if (uploadError) throw new Error(`Couldn't store the recording: ${uploadError.message}`);

    const { data: done, error: updateError } = await db
      .from("generations")
      .update({
        status: "DONE",
        model,
        audio_path: audioPath,
        seconds: Math.max(1, Math.round(audio.byteLength / MP3_BYTES_PER_SECOND)),
        error: null,
      })
      .eq("id", generation.id)
      .select("*")
      .single();
    if (updateError) throw new Error(updateError.message);

    await db.from("projects").update({ status: "APPROVED" }).eq("id", project.id).eq("user_id", userId);
    return json({ generation: done });
  } catch (error) {
    const message = error instanceof HttpError ? error.message : "The recording failed. Please try again.";
    await db.from("generations").update({ status: "FAILED", error: message }).eq("id", generation.id);
    throw error instanceof HttpError ? error : new HttpError(500, message);
  }
});