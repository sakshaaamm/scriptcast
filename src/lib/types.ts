// Rows as the app reads them. The schema lives in supabase/migrations.
export type Speaker = 'Host' | 'Guest';
export type DialogueTurn = { speaker: Speaker; text: string };
export type FormatKey = 'SHORT' | 'EXPLAINER' | 'NARRATION' | 'STORY' | 'AD' | 'PODCAST_INTRO';

export type Project = {
  id: string;
  user_id: string;
  title: string;
  brief: string;
  format: FormatKey;
  target_seconds: number;
  speakers: 1 | 2;
  status: 'DRAFT' | 'APPROVED';
  script: string;
  turns: DialogueTurn[] | null;
  word_count: number;
  revision: number;
  created_at: string;
  updated_at: string;
};

export type AgentStep = { label: string; state: 'done' | 'warn' };

export type Message = {
  id: string;
  project_id: string;
  role: 'user' | 'assistant';
  content: string;
  steps: AgentStep[] | null;
  created_at: string;
};

export type Clone = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  sample_path: string | null;
  preview_path: string | null;
  created_at: string;
};

export type Generation = {
  id: string;
  user_id: string;
  project_id: string;
  voice: string;
  guest_voice: string | null;
  script: string;
  turns: DialogueTurn[] | null;
  speed: number;
  status: 'RUNNING' | 'DONE' | 'FAILED';
  model: string | null;
  audio_path: string | null;
  seconds: number | null;
  error: string | null;
  created_at: string;
  projects: { title: string; format: FormatKey; speakers: 1 | 2 } | null;
};

export type AgentReply = { reply: string; steps: AgentStep[]; project: Project; model: string };