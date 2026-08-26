import dotenv from 'dotenv';
import {
  jobRepository,
  projectRepository,
  storyboardRepository,
  sceneRepository,
  exportRepository,
  storage,
  Job,
} from '@workspace/db';
import { generateStoryboardSpec, callOpenRouterStructured } from '../lib/openrouter';
import { generateSpeechWithTimestamps } from '../lib/elevenlabs';
import { manimClient } from '../lib/manim-client';

dotenv.config();

console.log('🚀 AI Video Gen Background Job Worker started.');

let isRunning = true;

process.on('SIGINT', () => {
  console.log('\n🛑 Worker stopping...');
  isRunning = false;
  process.exit(0);
});

async function processJob(job: Job) {
  console.log(`[Job ${job.id}] ⏳ Processing job type: ${job.job_type}...`);

  try {
    switch (job.job_type) {
      case 'plan_storyboard': {
        const { projectId } = job.payload;
        const project = await projectRepository.findById(projectId);
        if (!project) throw new Error(`Project ${projectId} not found`);

        const result = await generateStoryboardSpec(
          project.prompt,
          project.aspect_ratio,
          project.target_duration_seconds
        );

        if (!result.success || !result.data) {
          throw new Error(result.error || 'Failed to generate storyboard from OpenRouter');
        }

        const nextVersion = await storyboardRepository.getNextVersionNumber(projectId);
        const version = await storyboardRepository.create({
          projectId,
          versionNumber: nextVersion,
          specJson: result.data,
        });

        // Insert scenes into database
        const scenesToCreate = result.data.scenes.map((s, index) => ({
          storyboardVersionId: version.id,
          sceneKey: s.id || `scene_${String(index + 1).padStart(2, '0')}`,
          orderIndex: s.order || index + 1,
          sceneType: s.scene_type,
          visualDescription: s.visual_description,
          narrationText: s.narration,
          estimatedDurationSeconds: s.estimated_duration_seconds || 6.0,
          data: s.data || {},
        }));

        const createdScenes = await sceneRepository.createMany(scenesToCreate);

        await projectRepository.updateCurrentStoryboardVersion(projectId, version.id);
        await projectRepository.updateStatus(projectId, 'storyboard_ready');

        // Automatically enqueue generation for all scenes
        for (const scene of createdScenes) {
          await jobRepository.create({
            projectId,
            jobType: 'generate_scene',
            payload: { sceneId: scene.id, projectId },
          });
        }

        await jobRepository.completeJob(job.id, version.id);
        console.log(`[Job ${job.id}] ✅ Storyboard generated with ${createdScenes.length} scenes.`);
        break;
      }

      case 'generate_scene': {
        const { sceneId, projectId } = job.payload;
        const scene = await sceneRepository.findById(sceneId);
        const project = await projectRepository.findById(projectId);
        if (!scene || !project) throw new Error(`Scene or Project not found for sceneId: ${sceneId}`);

        const nextRenderVersion = await sceneRepository.getNextRenderVersionNumber(sceneId);

        let recipeOrComponent = 'title_card';
        let generatedCodeOrParams: Record<string, any> = {};

        if (scene.scene_type === 'remotion') {
          // LLM selection of Remotion component
          const prompt = `You are a motion graphics director. Choose the best Remotion component for this scene:
Description: "${scene.visual_description}"
Narration: "${scene.narration_text}"

Choose from:
- title_card (title, subtitle, badge)
- stat_counter (label, value, prefix, suffix, subtext)
- bar_chart (title, data: [{label, value, color}])
- kinetic_text (heading, points: string[])`;

          const remotionSchema = {
            type: 'object',
            properties: {
              component: {
                type: 'string',
                enum: ['title_card', 'stat_counter', 'bar_chart', 'kinetic_text'],
              },
              params: { type: 'object', additionalProperties: true },
            },
            required: ['component', 'params'],
            additionalProperties: false,
          };

          const llmRes = await callOpenRouterStructured<{ component: string; params: any }>(
            [{ role: 'user', content: prompt }],
            'remotion_param_selection',
            remotionSchema
          );

          if (llmRes.success && llmRes.data) {
            recipeOrComponent = llmRes.data.component;
            generatedCodeOrParams = llmRes.data.params;
          } else {
            generatedCodeOrParams = {
              title: scene.visual_description.slice(0, 40),
              subtitle: scene.narration_text.slice(0, 80),
            };
          }
        } else {
          // Manim Scene
          recipeOrComponent = 'function_graph';
          generatedCodeOrParams = {
            title: scene.visual_description.slice(0, 40),
            function: 'x**2 - 2',
            x_min: -3,
            x_max: 3,
            show_tangent: true,
          };
        }

        const render = await sceneRepository.createRender({
          sceneId: scene.id,
          projectId,
          versionNumber: nextRenderVersion,
          sceneType: scene.scene_type,
          recipeOrComponent,
          generatedCodeOrParams,
          status: 'generating',
        });

        // Enqueue TTS audio generation
        await jobRepository.create({
          projectId,
          jobType: 'tts_scene',
          payload: { sceneId: scene.id, renderId: render.id, narrationText: scene.narration_text },
        });

        await jobRepository.completeJob(job.id, render.id);
        console.log(`[Job ${job.id}] ✅ Scene ${scene.scene_key} parameterized (${scene.scene_type} / ${recipeOrComponent}).`);
        break;
      }

      case 'tts_scene': {
        const { sceneId, renderId, narrationText } = job.payload;
        const scene = await sceneRepository.findById(sceneId);
        if (!scene) throw new Error(`Scene ${sceneId} not found`);

        let audioUrl: string | null = null;
        let wordTimestamps: any[] = [];
        let durationSeconds = scene.estimated_duration_seconds || 6.0;

        try {
          const ttsResult = await generateSpeechWithTimestamps(narrationText);
          const s3Key = `audio/${scene.id}_${Date.now()}.mp3`;

          try {
            audioUrl = await storage.uploadBuffer(s3Key, ttsResult.audioBuffer, 'audio/mpeg');
          } catch (storageErr) {
            console.warn('MinIO upload failed, saving as inline ref or local path', storageErr);
            audioUrl = `data:audio/mp3;base64,${ttsResult.audioBuffer.toString('base64')}`;
          }

          wordTimestamps = ttsResult.wordTimestamps;
          durationSeconds = ttsResult.durationSeconds;
        } catch (err: any) {
          console.warn(`ElevenLabs TTS generation skipped or failed (${err.message}). Using fallback timestamps.`);
        }

        await sceneRepository.updateRender(renderId, {
          audioAssetRef: audioUrl || undefined,
          audioDurationSeconds: durationSeconds,
          wordTimestamps,
        });

        // Enqueue render if it's a Manim scene
        if (scene.scene_type === 'manim') {
          await jobRepository.create({
            projectId: job.project_id,
            jobType: 'render_scene',
            payload: { sceneId, renderId, durationSeconds },
          });
        } else {
          // Remotion scenes render in real-time in the browser Player
          await sceneRepository.updateRender(renderId, { status: 'ready' });
        }

        await jobRepository.completeJob(job.id);
        console.log(`[Job ${job.id}] ✅ TTS audio generated for scene (${durationSeconds.toFixed(1)}s).`);
        break;
      }

      case 'render_scene': {
        const { sceneId, renderId, durationSeconds } = job.payload;
        const scene = await sceneRepository.findById(sceneId);
        const render = await sceneRepository.findLatestRenderBySceneId(sceneId);
        const project = scene ? await projectRepository.findById(job.project_id || '') : null;

        if (!scene || !render) throw new Error(`Scene or render not found for ${sceneId}`);

        if (scene.scene_type === 'manim') {
          const manimRes = await manimClient.renderRecipe(
            render.recipe_or_component || 'function_graph',
            render.generated_code_or_params,
            durationSeconds || 6.0,
            project?.aspect_ratio || '16:9'
          );

          if (!manimRes.success) {
            await sceneRepository.updateRender(renderId, {
              status: 'failed',
              errorDetail: manimRes.stderr || manimRes.error || 'Manim render error',
            });
            throw new Error(`Manim render failed: ${manimRes.stderr}`);
          }

          await sceneRepository.updateRender(renderId, {
            previewAssetRef: manimRes.video_url || manimRes.local_path,
            status: 'ready',
          });
        }

        await jobRepository.completeJob(job.id);
        console.log(`[Job ${job.id}] ✅ Scene ${scene.scene_key} rendered successfully.`);
        break;
      }

      default:
        console.log(`Unknown job type: ${job.job_type}`);
        await jobRepository.completeJob(job.id);
    }
  } catch (error: any) {
    console.error(`[Job ${job.id}] ❌ Error processing job:`, error);
    await jobRepository.failJob(job.id, error?.message || 'Job execution failed');
  }
}

async function startWorkerLoop() {
  while (isRunning) {
    try {
      const job = await jobRepository.acquireNextPendingJob();
      if (job) {
        await processJob(job);
      } else {
        // Sleep for 2 seconds when queue is empty
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    } catch (err) {
      console.error('Worker loop error:', err);
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
}

startWorkerLoop().catch((err) => {
  console.error('Fatal worker error:', err);
});
