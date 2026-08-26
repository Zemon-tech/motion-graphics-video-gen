import { StoryboardSpec, AspectRatio, loadEnv, getEnv } from '@workspace/db';

loadEnv();

export function getOpenRouterApiKey(): string {
  return getEnv('OPENROUTER_API_KEY');
}

export function getOpenRouterModel(): string {
  return getEnv('OPENROUTER_MODEL', 'qwen/qwen3.7-flash');
}

export interface OpenRouterResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  rawResponse?: any;
}

export async function callOpenRouterStructured<T>(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  schemaName: string,
  schema: Record<string, any>,
  modelOverride?: string
): Promise<OpenRouterResponse<T>> {
  const apiKey = getOpenRouterApiKey();
  const model = modelOverride || getOpenRouterModel();

  if (!apiKey) {
    return {
      success: false,
      error: 'OPENROUTER_API_KEY is not configured in .env. Please set OPENROUTER_API_KEY in the root .env file.',
    };
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'AI Motion Video Generator',
      },
      body: JSON.stringify({
        model,
        messages,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: schemaName,
            strict: true,
            schema,
          },
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      let parsedError = errorText;
      try {
        const errorJson = JSON.parse(errorText);
        parsedError = errorJson.error?.message || errorJson.message || errorText;
      } catch {}

      return {
        success: false,
        error: `OpenRouter API returned ${response.status} (${model}): ${parsedError}`,
      };
    }

    const json = await response.json();
    const messageContent = json.choices?.[0]?.message?.content;

    if (!messageContent) {
      return {
        success: false,
        error: 'OpenRouter returned empty message content',
        rawResponse: json,
      };
    }

    const parsedData: T = JSON.parse(messageContent);
    return {
      success: true,
      data: parsedData,
      rawResponse: json,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unknown error calling OpenRouter',
    };
  }
}

// Storyboard Generation Schema
const storyboardJsonSchema = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Catchy and professional title for the video' },
    target_duration_seconds: { type: 'number', description: 'Overall target duration in seconds' },
    aspect_ratio: { type: 'string', enum: ['16:9', '9:16'], description: 'Video orientation' },
    scenes: {
      type: 'array',
      description: 'Ordered sequence of scenes making up the full video',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Unique scene ID, e.g. scene_01' },
          order: { type: 'number', description: 'Order index starting from 1' },
          scene_type: {
            type: 'string',
            enum: ['remotion', 'manim'],
            description: 'Renderer assignment. Use manim for math/geometry/data derivations; remotion for titles/kinetic text/stats/charts.',
          },
          visual_description: {
            type: 'string',
            description: 'Detailed description of the visual animations and elements in this scene',
          },
          narration: {
            type: 'string',
            description: 'Engaging, conversational voiceover narration script for this scene',
          },
          estimated_duration_seconds: {
            type: 'number',
            description: 'Estimated scene duration in seconds based on narration length (approx 2.5-3 words per sec)',
          },
        },
        required: ['id', 'order', 'scene_type', 'visual_description', 'narration', 'estimated_duration_seconds'],
        additionalProperties: false,
      },
    },
  },
  required: ['title', 'target_duration_seconds', 'aspect_ratio', 'scenes'],
  additionalProperties: false,
};

export async function generateStoryboardSpec(
  prompt: string,
  aspectRatio: AspectRatio = '16:9',
  targetDurationSeconds = 180
): Promise<OpenRouterResponse<StoryboardSpec>> {
  const messages = [
    {
      role: 'system' as const,
      content: `You are an expert motion graphics director and storyboard planner for professional video content.
You break down a user's prompt into an engaging, structured scene-by-scene storyboard.

Rules:
1. Select 'manim' for mathematical derivations, geometric animations, calculus/algebra formulas, or 2D/3D coordinate graphs.
2. Select 'remotion' for title cards, metric/stat counters, bar/line charts, kinetic typography, and bullet callouts.
3. Keep narration natural, punchy, and clear.
4. Set reasonable scene durations (typically 4-12 seconds per scene).
5. Target aspect ratio: ${aspectRatio}.`,
    },
    {
      role: 'user' as const,
      content: `Create a video storyboard for the following prompt:
Prompt: "${prompt}"
Aspect Ratio: ${aspectRatio}
Target Duration: ${targetDurationSeconds} seconds.`,
    },
  ];

  return callOpenRouterStructured<StoryboardSpec>(messages, 'storyboard_spec', storyboardJsonSchema);
}
