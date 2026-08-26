export type ProjectStatus =
  | 'draft'
  | 'storyboard_ready'
  | 'generating_scenes'
  | 'scenes_ready'
  | 'composing'
  | 'completed'
  | 'failed';

export type AspectRatio = '16:9' | '9:16';

export type SceneType = 'remotion' | 'manim';

export type RenderStatus = 'pending' | 'generating' | 'ready' | 'failed';

export type JobType =
  | 'plan_storyboard'
  | 'generate_scene'
  | 'render_scene'
  | 'tts_scene'
  | 'compose_master'
  | 'render_final';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Project {
  id: string;
  title: string;
  prompt: string;
  aspect_ratio: AspectRatio;
  target_duration_seconds: number;
  status: ProjectStatus;
  current_storyboard_version_id: string | null;
  exported_asset_ref?: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface StoryboardSpec {
  title: string;
  target_duration_seconds: number;
  aspect_ratio: AspectRatio;
  scenes: Array<{
    id: string;
    order: number;
    scene_type: SceneType;
    visual_description: string;
    narration: string;
    estimated_duration_seconds: number;
    data?: Record<string, any>;
  }>;
}

export interface StoryboardVersion {
  id: string;
  project_id: string;
  version_number: number;
  spec_json: StoryboardSpec;
  created_at: Date;
}

export interface Scene {
  id: string;
  storyboard_version_id: string;
  scene_key: string;
  order_index: number;
  scene_type: SceneType;
  visual_description: string;
  narration_text: string;
  estimated_duration_seconds: number;
  data: Record<string, any>;
  created_at: Date;
}

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface SceneRender {
  id: string;
  scene_id: string;
  project_id: string;
  version_number: number;
  scene_type: SceneType;
  recipe_or_component: string | null;
  generated_code_or_params: Record<string, any>;
  audio_asset_ref: string | null;
  audio_duration_seconds: number | null;
  word_timestamps: WordTimestamp[];
  preview_asset_ref: string | null;
  status: RenderStatus;
  approved: boolean;
  error_detail: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface Job {
  id: string;
  project_id: string | null;
  job_type: JobType;
  status: JobStatus;
  payload: Record<string, any>;
  result_ref: string | null;
  error: string | null;
  attempts: number;
  max_attempts: number;
  created_at: Date;
  updated_at: Date;
}

export interface Export {
  id: string;
  project_id: string;
  storyboard_version_id: string | null;
  output_asset_ref: string;
  resolution: string;
  aspect_ratio: AspectRatio;
  file_size_bytes: number | null;
  duration_seconds: number | null;
  status: 'rendering' | 'ready' | 'failed';
  error_detail?: string | null;
  created_at: Date;
}
