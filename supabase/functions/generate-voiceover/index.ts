// Records an approved script into an MP3. The app creates no storage paths and
// sends no audio: this function reads the project and voice rows as the user,
// calls the fixed free voice model, and writes the result into the user's folder.
import { Buffer } from "node:buffer";
import { handleCors, HttpError, json, messageFor, statusFor } from "../_shared/http.ts";
import { requireUser } from "../_shared/auth.ts";
import { createSpeech, type VoiceReference } from "../_shared/openrouter.ts";
import { LIBRARY_VOICE_IDS } from "../_shared/voices.ts";
import { parseDialogue, type DialogueTurn } from "../_shared/script.ts";
import { consumeUsage, updateUsage } from "../_shared/usage.ts";

type Project = {
  id: string;
  title: string;
  script: string;
  speakers: number;
  turns: DialogueTurn[] | null;
};

type VoiceRow = {
  id: string;
  name: string;
  sample_path: string | null;
};

const MP3_BYTES_PER_SECOND = 128_000 / 8;

// Fish's free MP3s are bare frames with no container header, so clips can be joined
// byte-for-byte. Add real silence between cloned dialogue lines.
function silence(seconds: number) {
  const frameBytes = 417; // MPEG-1 Layer III, 128 kbps, 44.1 kHz
  const frames = Math.round((seconds * 44_100) / 1152);
  const bytes = new Uint8Array(frameBytes * frames);
  for (let frame = 0; frame < frames; frame++) {
    bytes.set([0xff, 0xfb, 0x90, 0xc4], frame * frameBytes);
  }
  return bytes.buffer;
}

function joinClips(clips: ArrayBuffer[]) {
  const pause = silence(0.55);
  const parts = clips.flatMap((clip, index) => (index ? [pause, clip] : [clip]));
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(new Uint8Array(part), offset);
    offset += part.byteLength;
  }
  return joined.buffer;
}

function extensionOf(path: string) {
  return path.split(".").pop()?.toLowerCase() ?? "m4a";
}

Deno.serve(async (request) => {
  const cors = handleCors(request);
  if (cors) return cors;

  let generationId: string | null = null;
  let db: Awaited<ReturnType<typeof requireUser>>["db"] | null = null;

  try {
    if (request.method !== "POST") throw new HttpError(405, "Use POST.");
    const caller = await requireUser(request);
    db = caller.db;

    const body = await request.json().catch(() => null);
    const projectId = String(body?.projectId ?? "");
    const voice = String(body?.voice ?? "");
    const guestVoice = String(body?.guestVoice ?? "");
    const speed = Math.min(2, Math.max(0.5, Number(body?.speed ?? 1) || 1));
    if (!projectId || !voice) throw new HttpError(400, "Choose a project and a voice.");

    const { data: project, error } = await db.from("projects").select("*").eq("id", projectId).single();
    if (error || !project) throw new HttpError(404, "That project doesn't exist.");
    if (!project.script?.trim()) throw new HttpError(400, "Write a script before recording it.");
    if (project.speakers === 2 && !guestVoice) throw new HttpError(400, "Choose a voice for the guest.");

    // Only library ids and clones owned by this user are valid voices.
    const requested = [...new Set(project.speakers === 2 ? [voice, guestVoice] : [voice])];
    const cloneIds = requested.filter((id) => !LIBRARY_VOICE_IDS.has(id));
    const { data: clones } = cloneIds.length
      ? await db.from("voices").select("id, name, sample_path").in("id", cloneIds)
      : { data: [] as VoiceRow[] };
    const cloneById = new Map((clones ?? []).map((clone) => [clone.id, clone as VoiceRow]));
    for (const id of cloneIds) {
      if (!cloneById.has(id)) throw new HttpError(400, "That voice was deleted. Pick another one.");
    }

    const turns: DialogueTurn[] | null =
      project.speakers === 2
        ? (project.turns as DialogueTurn[] | null) ?? parseDialogue(project.script)
        : null;
    if (turns && turns.length === 0) throw new HttpError(400, "The dialogue has no lines to record.");

    const { data: generation, error: insertError } = await db
      .from("generations")
      .insert({
        user_id: caller.userId,
        project_id: project.id,
        voice,
        guest_voice: project.speakers === 2 ? guestVoice : null,
        script: project.script,
        turns,
        status: "RUNNING",
      })
      .select("*")
      .single();
    if (insertError || !generation) throw new Error(insertError?.message ?? "Couldn't start the recording.");
    generationId = generation.id;

    const references = new Map<string, Promise<VoiceReference>>();
    const referenceFor = (cloneId: string) => {
      if (!references.has(cloneId)) {
        references.set(
          cloneId,
          (async () => {
            const clone = cloneById.get(cloneId)!;
            if (!clone.sample_path) throw new HttpError(400, `The voice "${clone.name}" has no recording.`);
            const { data: file, error: downloadError } = await db!.storage.from("audio").download(clone.sample_path);
            if (downloadError || !file) throw new Error(`Couldn't load the voice "${clone.name}".`);
            return {
              data: Buffer.from(await file.arrayBuffer()).toString("base64"),
              format: extensionOf(clone.sample_path),
            };
          })(),
        );
      }
      return references.get(cloneId)!;
    };

    let audio: ArrayBuffer;
    let model = "";

    const speak = async (voiceId: string, text: string) => {
      const usageId = await consumeUsage(caller.userId, "SPEECH");
      const isLibrary = LIBRARY_VOICE_IDS.has(voiceId);
      const result = await createSpeech({
        input: text,
        voice: isLibrary ? voiceId : undefined,
        reference: isLibrary ? undefined : await referenceFor(voiceId),
        speed,
      });
      model = result.model;
      await updateUsage(usageId, result.model, 0);
      return result.audio;
    };

    if (turns) {
      const usesClone = cloneIds.length > 0;
      if (!usesClone) {
        // Both library voices can be voiced in one multi-speaker request.
        const usageId = await consumeUsage(caller.userId, "SPEECH");
        const result = await createSpeech({
          input: turns.map((turn) => ({
            text: turn.text,
            voice: turn.speaker === "Guest" ? guestVoice : voice,
          })),
          speed,
        });
        model = result.model;
        await updateUsage(usageId, result.model, 0);
        audio = result.audio;
      } else {
        // Fish can't take a reference clip in multi-speaker input, so cloned lines
        // are recorded one at a time and joined with a short pause.
        const clips: ArrayBuffer[] = [];
        for (const turn of turns) {
          clips.push(await speak(turn.speaker === "Guest" ? guestVoice : voice, turn.text));
        }
        audio = joinClips(clips);
      }
    } else {
      audio = await speak(voice, project.script);
    }

    if (audio.byteLength < 500) throw new Error("The voice model returned an empty recording. Try again.");

    const audioPath = `${caller.userId}/${generationId}.mp3`;
    const { error: uploadError } = await db.storage.from("audio").upload(audioPath, audio, {
      contentType: "audio/mpeg",
      upsert: true,
    });
    if (uploadError) throw new Error(`Couldn't store the recording: ${uploadError.message}`);

    const seconds = Math.max(1, Math.round(audio.byteLength / MP3_BYTES_PER_SECOND));
    const { data: saved, error: updateError } = await db
      .from("generations")
      .update({ status: "DONE", model, audio_path: audioPath, seconds, error: null })
      .eq("id", generationId)
      .select("*")
      .single();
    if (updateError) throw new Error(updateError.message);

    return json({ generation: saved });
  } catch (error) {
    const message = messageFor(error);
    if (db && generationId) {
      await db.from("generations").update({ status: "FAILED", error: message }).eq("id", generationId);
    }
    return json({ error: message, generationId }, statusFor(error));
  }
});