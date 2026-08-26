import { AspectRatio, loadEnv, getEnv } from '@workspace/db';

loadEnv();

export function getManimWorkerUrl(): string {
  const host = getEnv('UBUNTU_HOST_IP', 'localhost');
  return getEnv('MANIM_WORKER_URL', `http://${host}:${getEnv('MANIM_WORKER_PORT', '8000')}`);
}

export interface ManimRenderResponse {
  success: boolean;
  video_url?: string;
  local_path?: string;
  duration_seconds: number;
  stdout: string;
  stderr: string;
  error?: string;
}

export class ManimWorkerClient {
  private baseUrlOverride?: string;

  constructor(baseUrl?: string) {
    this.baseUrlOverride = baseUrl;
  }

  get baseUrl(): string {
    return (this.baseUrlOverride || getManimWorkerUrl()).replace(/\/$/, '');
  }

  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${this.baseUrl}/health`, { signal: AbortSignal.timeout(4000) });
      return res.ok;
    } catch {
      return false;
    }
  }

  async renderRecipe(
    recipeName: string,
    params: Record<string, any>,
    durationSeconds = 6.0,
    aspectRatio: AspectRatio = '16:9',
    quality: 'l' | 'm' | 'h' = 'm'
  ): Promise<ManimRenderResponse> {
    const res = await fetch(`${this.baseUrl}/render-recipe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipe_name: recipeName,
        params,
        duration_seconds: durationSeconds,
        aspect_ratio: aspectRatio,
        quality,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return {
        success: false,
        duration_seconds: durationSeconds,
        stdout: '',
        stderr: text,
        error: `Manim service returned ${res.status}: ${text}`,
      };
    }

    return res.json();
  }

  async renderCode(
    pythonCode: string,
    sceneClass = 'GeneratedScene',
    durationSeconds = 6.0,
    aspectRatio: AspectRatio = '16:9',
    quality: 'l' | 'm' | 'h' = 'm'
  ): Promise<ManimRenderResponse> {
    const res = await fetch(`${this.baseUrl}/render-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        python_code: pythonCode,
        scene_class: sceneClass,
        duration_seconds: durationSeconds,
        aspect_ratio: aspectRatio,
        quality,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return {
        success: false,
        duration_seconds: durationSeconds,
        stdout: '',
        stderr: text,
        error: `Manim service returned ${res.status}: ${text}`,
      };
    }

    return res.json();
  }
}

export const manimClient = new ManimWorkerClient();
