// Server state: TanStack Query hooks over Supabase (row-level security scopes every query
// to the signed-in user) and the Edge Functions.
import { useAuth, useUser } from '@clerk/expo';
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { messageFor } from '@/lib/errors';
import { shareAudio, type AudioUpload } from '@/lib/files';
import { titleFromBrief } from '@/lib/script';
import type { Supabase } from '@/lib/supabase';
import type { AgentReply, Clone, FormatKey, Generation, Message, Project } from '@/lib/types';
import { CLONE_COLORS } from '@/lib/voices';

import { useApi, useSupabase } from './use-backend';

export const keys = {
  projects: (userId: string | null | undefined) => ['projects', userId] as const,
  project: (id: string) => ['project', id] as const,
  messages: (projectId: string) => ['messages', projectId] as const,
  clones: (userId: string | null | undefined) => ['clones', userId] as const,
  generations: (userId: string | null | undefined) => ['generations', userId] as const,
  generation: (id: string) => ['generation', id] as const,
  usage: (userId: string | null | undefined) => ['usage', userId] as const,
  signedUrl: (path: string | null | undefined) => ['signed-url', path] as const,
};

const sendMessageKey = (projectId: string) => ['send-message', projectId] as const;
const recordKey = (projectId: string) => ['record', projectId] as const;

function must<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

// ── Profile ──────────────────────────────────────────────────────────────────────────
type ProfileValues = { id: string; email: string | null; name: string | null };

function useProfileValues(): ProfileValues | null {
  const { user } = useUser();
  if (!user) return null;
  return {
    id: user.id,
    email: user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? null,
    name: user.fullName || null,
  };
}

async function upsertProfile(supabase: Supabase, profile: ProfileValues) {
  if (!profile.email) return;
  const { error } = await supabase
    .from('profiles')
    .upsert({ clerk_id: profile.id, email: profile.email, name: profile.name }, { onConflict: 'clerk_id' });
  if (error) throw new Error(error.message);
}

// Keeps the profiles row (which projects and voices reference) in step with Clerk
export function useProfileSync() {
  const supabase = useSupabase();
  const profile = useProfileValues();
  const id = profile?.id;
  const email = profile?.email ?? null;
  const name = profile?.name ?? null;

  useEffect(() => {
    if (!id || !email) return;
    upsertProfile(supabase, { id, email, name }).catch((error) => console.warn("Couldn't sync profile:", messageFor(error)));
  }, [supabase, id, email, name]);
}

// ── Projects and the Studio ─────────────────────────────────────────────────────────
export function useProjects() {
  const { userId } = useAuth();
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.projects(userId),
    enabled: !!userId,
    queryFn: async () =>
      must<Project[]>(await supabase.from('projects').select('*').order('updated_at', { ascending: false })),
  });
}

export function useProject(id: string) {
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.project(id),
    enabled: !!id,
    queryFn: async () => must<Project | null>(await supabase.from('projects').select('*').eq('id', id).maybeSingle()),
  });
}

export function useMessages(projectId: string) {
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.messages(projectId),
    enabled: !!projectId,
    queryFn: async () =>
      must<Message[]>(
        await supabase.from('messages').select('*').eq('project_id', projectId).order('created_at', { ascending: true }),
      ),
  });
}

export function useCreateProject() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();
  const profile = useProfileValues();

  return useMutation({
    mutationFn: async (input: { brief: string; format: FormatKey; target_seconds: number; speakers: 1 | 2 }) => {
      if (!profile) throw new Error('Sign in first.');
      await upsertProfile(supabase, profile);
      return must<Project>(
        await supabase
          .from('projects')
          .insert({ user_id: profile.id, title: titleFromBrief(input.brief), ...input })
          .select('*')
          .single(),
      );
    },
    onSuccess: (project) => {
      queryClient.setQueryData(keys.project(project.id), project);
      return queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });
}

export function useDeleteProject() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (projectId: string) => {
      // Rows cascade, but files don't: remove the project's recordings from Storage first
      const recordings = must<{ audio_path: string | null }[]>(
        await supabase.from('generations').select('audio_path').eq('project_id', projectId),
      );
      const paths = recordings.map((row) => row.audio_path).filter((path): path is string => !!path);
      if (paths.length) {
        const { error } = await supabase.storage.from('audio').remove(paths);
        if (error) throw new Error(error.message);
      }
      must(await supabase.from('projects').delete().eq('id', projectId));
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
        queryClient.invalidateQueries({ queryKey: ['generations'] }),
      ]),
  });
}

// One message to the writing agent. The whole tool loop runs in the studio-agent function.
export function useSendMessage(projectId: string) {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: sendMessageKey(projectId),
    mutationFn: (message: string) => api<AgentReply>('studio-agent', { projectId, message }),
    onSuccess: async (result) => {
      queryClient.setQueryData(keys.project(projectId), result.project);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.messages(projectId) }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
        queryClient.invalidateQueries({ queryKey: ['usage'] }),
      ]);
    },
  });
}

// Whether the agent is working on this project, even if the request started on another visit
export function useWritingState(projectId: string) {
  const pending = useMutationState({
    filters: { mutationKey: sendMessageKey(projectId), status: 'pending' },
    select: (mutation) => mutation.state.variables as string,
  });
  return { isWriting: pending.length > 0, pendingText: pending.at(-1) ?? null };
}

// ── Voices ──────────────────────────────────────────────────────────────────────────
export function useClones() {
  const { userId } = useAuth();
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.clones(userId),
    enabled: !!userId,
    queryFn: async () => must<Clone[]>(await supabase.from('voices').select('*').order('created_at', { ascending: true })),
  });
}

// Saves a clone: the row first (for its id), then the sample, then the sample's path.
// If the upload fails, the row is removed so a half-saved voice never shows up.
export function useCreateClone() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();
  const profile = useProfileValues();

  return useMutation({
    mutationFn: async ({ name, sample }: { name: string; sample: AudioUpload }) => {
      if (!profile) throw new Error('Sign in first.');
      await upsertProfile(supabase, profile);
      const existing = queryClient.getQueryData<Clone[]>(keys.clones(profile.id)) ?? [];
      const clone = must<Clone>(
        await supabase
          .from('voices')
          .insert({ user_id: profile.id, name, color: CLONE_COLORS[existing.length % CLONE_COLORS.length] })
          .select('*')
          .single(),
      );

      try {
        const path = `${profile.id}/voices/${clone.id}/sample.${sample.extension}`;
        const { error } = await supabase.storage
          .from('audio')
          .upload(path, sample.bytes, { contentType: sample.contentType, upsert: true });
        if (error) throw new Error(error.message);
        return must<Clone>(await supabase.from('voices').update({ sample_path: path }).eq('id', clone.id).select('*').single());
      } catch (error) {
        await supabase.from('voices').delete().eq('id', clone.id);
        throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clones'] }),
  });
}

export function useDeleteClone() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (clone: Clone) => {
      const paths = [clone.sample_path, clone.preview_path].filter((path): path is string => !!path);
      if (paths.length) {
        const { error } = await supabase.storage.from('audio').remove(paths);
        if (error) throw new Error(error.message);
      }
      must(await supabase.from('voices').delete().eq('id', clone.id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clones'] }),
  });
}

// ── Recordings ──────────────────────────────────────────────────────────────────────
const GENERATION_COLUMNS = '*, projects(title, format, speakers)';

export function useGenerations() {
  const { userId } = useAuth();
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.generations(userId),
    enabled: !!userId,
    queryFn: async () =>
      must<Generation[]>(
        await supabase.from('generations').select(GENERATION_COLUMNS).order('created_at', { ascending: false }),
      ),
  });
}

export function useGeneration(id: string) {
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.generation(id),
    enabled: !!id,
    queryFn: async () =>
      must<Generation | null>(await supabase.from('generations').select(GENERATION_COLUMNS).eq('id', id).maybeSingle()),
    // A recording started elsewhere finishes on the server; check back until it does
    refetchInterval: (query) => (query.state.data?.status === 'RUNNING' ? 3000 : false),
  });
}

export function useRecordVoiceover(projectId: string) {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: recordKey(projectId),
    mutationFn: (input: { voice: string; guestVoice?: string; speed: number }) =>
      api<{ generation: Generation }>('generate-voiceover', { projectId, ...input }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['generations'] }),
        queryClient.invalidateQueries({ queryKey: ['usage'] }),
        queryClient.invalidateQueries({ queryKey: keys.project(projectId) }),
        queryClient.invalidateQueries({ queryKey: ['projects'] }),
      ]),
  });
}

export function useRecordingState(projectId: string) {
  return useMutationState({ filters: { mutationKey: recordKey(projectId), status: 'pending' } }).length > 0;
}

export function useDeleteGeneration() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (generation: Generation) => {
      if (generation.audio_path) {
        const { error } = await supabase.storage.from('audio').remove([generation.audio_path]);
        if (error) throw new Error(error.message);
      }
      must(await supabase.from('generations').delete().eq('id', generation.id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['generations'] }),
  });
}

// Private files play through a signed link that works for an hour
export function useSignedUrl(path: string | null | undefined) {
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.signedUrl(path),
    enabled: !!path,
    staleTime: 45 * 60_000,
    gcTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('audio').createSignedUrl(path!, 60 * 60);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
  });
}

export function useShareRecording() {
  const supabase = useSupabase();
  return useMutation({
    mutationFn: async ({ path, title }: { path: string; title: string }) => {
      const slug = title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);
      const fileName = `${slug || 'voice-over'}.mp3`;
      const { data, error } = await supabase.storage
        .from('audio')
        .createSignedUrl(path, 10 * 60, Platform.OS === 'web' ? { download: fileName } : undefined);
      if (error) throw new Error(error.message);
      await shareAudio(data.signedUrl, fileName);
    },
  });
}

// ── Usage ───────────────────────────────────────────────────────────────────────────
export function useUsageToday() {
  const { userId } = useAuth();
  const supabase = useSupabase();
  return useQuery({
    queryKey: keys.usage(userId),
    enabled: !!userId,
    queryFn: async () => {
      const since = new Date();
      since.setUTCHours(0, 0, 0, 0);
      const rows = must<{ kind: 'CHAT' | 'SPEECH' }[]>(
        await supabase.from('usage_events').select('kind').gte('created_at', since.toISOString()),
      );
      return {
        chat: rows.filter((row) => row.kind === 'CHAT').length,
        speech: rows.filter((row) => row.kind === 'SPEECH').length,
      };
    },
  });
}