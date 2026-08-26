import {
  sql,
  loadEnv,
  getEnv,
  jobRepository,
  projectRepository,
  storyboardRepository,
  sceneRepository,
  exportRepository,
  storage,
  Job,
} from '@workspace/db';
import {
  defaultTheme,
  MasterCompositionProps,
  SceneRenderItem,
} from '@workspace/remotion';
import { renderMasterToMp4 } from '@workspace/remotion/renderer';
import fs from 'fs';
import { generateStoryboardSpec, callOpenRouterStructured, getOpenRouterApiKey, getOpenRouterModel } from '../lib/openrouter';
import { generateSpeechWithTimestamps, getElevenLabsApiKey } from '../lib/elevenlabs';
import { manimClient, getManimWorkerUrl } from '../lib/manim-client';
import { generateManimPythonCode, renderManimWithSelfCorrection } from '../lib/manim-generator';

loadEnv();

console.log('\n======================================================');
console.log('🚀 AI Motion Video Generator — Background Worker');
console.log('======================================================');
console.log(`Database Host:     ${getEnv('UBUNTU_HOST_IP', 'localhost')}`);
console.log(`OpenRouter Model:  ${getOpenRouterModel()}`);
console.log(`OpenRouter API:    ${getOpenRouterApiKey() ? '✅ Configured' : '❌ MISSING (Set OPENROUTER_API_KEY in .env)'}`);
console.log(`ElevenLabs TTS:    ${getElevenLabsApiKey() ? '✅ Configured' : '❌ MISSING (Set ELEVENLABS_API_KEY in .env)'}`);
console.log(`Manim Worker URL:  ${getManimWorkerUrl()}`);
console.log('======================================================\n');
console.log('⏳ Polling PostgreSQL jobs table for pending tasks...\n');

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
          // LLM selection of Remotion component from the expanded catalog
          const prompt = `You are a motion graphics director. Choose the best Remotion React component and customize its parameters for this scene:
Description: "${scene.visual_description}"
Narration: "${scene.narration_text}"

Choose from:
1. title_card: { title: string, subtitle?: string, badge?: string }
2. stat_counter: { label: string, value: number, prefix?: string, suffix?: string, subtext?: string }
3. bar_chart: { title: string, data: Array<{ label: string, value: number, color?: string }>, maxValue?: number }
4. kinetic_text: { heading: string, points: string[] }
5. split_comparison: { heading?: string, leftTitle: string, leftBadge?: string, leftPoints: string[], rightTitle: string, rightBadge?: string, rightPoints: string[] }
6. code_window: { title?: string, language?: string, code: string, highlightLines?: number[], caption?: string }
7. progress_radial: { label: string, targetPercent: number, subtext?: string, metricPrefix?: string, metricSuffix?: string }
8. feature_grid: { title?: string, subtitle?: string, items: Array<{ title: string, description: string, badge?: string }> }`;

          const remotionSchema = {
            type: 'object',
            properties: {
              component: {
                type: 'string',
                enum: [
                  'title_card',
                  'stat_counter',
                  'bar_chart',
                  'kinetic_text',
                  'split_comparison',
                  'code_window',
                  'progress_radial',
                  'feature_grid',
                ],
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
          // Dynamic Manim Python code generation
          console.log(`[Job ${job.id}] 🧠 Generating custom Manim Python code for scene ${scene.scene_key}...`);
          try {
            const pythonCode = await generateManimPythonCode(
              scene.visual_description,
              scene.narration_text,
              scene.estimated_duration_seconds || 6.0,
              project.aspect_ratio
            );
            recipeOrComponent = 'manim_code';
            generatedCodeOrParams = {
              python_code: pythonCode,
              title: scene.visual_description.slice(0, 50),
            };
          } catch (err: any) {
            console.warn(`[Job ${job.id}] Manim code generation fallback:`, err.message);
            recipeOrComponent = 'function_graph';
            generatedCodeOrParams = {
              title: scene.visual_description.slice(0, 40),
              function: 'x**2 - 2',
              x_min: -3,
              x_max: 3,
              show_tangent: true,
            };
          }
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

        if (!wordTimestamps || wordTimestamps.length === 0) {
          const words = (narrationText || '').trim().split(/\s+/).filter(Boolean);
          const perWordDuration = Math.max(0.3, durationSeconds / Math.max(1, words.length));
          wordTimestamps = words.map((w: string, i: number) => ({
            word: w,
            start: Number((i * perWordDuration).toFixed(2)),
            end: Number(((i + 1) * perWordDuration).toFixed(2)),
          }));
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
          await sceneRepository.updateRender(renderId, { status: 'ready', approved: true });
          await checkAndAdvanceProjectStatus(job.project_id, scene.storyboard_version_id);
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
          console.log(`[Job ${job.id}] 📐 Rendering Manim animation for scene ${scene.scene_key}...`);
          let manimRes;

          if (render.recipe_or_component === 'manim_code' && render.generated_code_or_params?.python_code) {
            manimRes = await renderManimWithSelfCorrection(
              render.generated_code_or_params.python_code,
              scene.visual_description,
              durationSeconds || 6.0,
              project?.aspect_ratio || '16:9'
            );
          } else {
            manimRes = await manimClient.renderRecipe(
              render.recipe_or_component || 'function_graph',
              render.generated_code_or_params,
              durationSeconds || 6.0,
              project?.aspect_ratio || '16:9'
            );
          }

          if (!manimRes.success) {
            await sceneRepository.updateRender(renderId, {
              status: 'failed',
              errorDetail: manimRes.stderr || manimRes.error || 'Manim render error',
            });
            throw new Error(`Manim render failed: ${manimRes.stderr || manimRes.error}`);
          }

          await sceneRepository.updateRender(renderId, {
            previewAssetRef: manimRes.video_url || manimRes.local_path,
            status: 'ready',
            approved: true,
          });
        }

        await checkAndAdvanceProjectStatus(job.project_id, scene.storyboard_version_id);
        await jobRepository.completeJob(job.id);
        console.log(`[Job ${job.id}] ✅ Scene ${scene.scene_key} rendered successfully.`);
        break;
      }

      case 'compose_master': {
        const { projectId, exportId } = job.payload;
        const project = await projectRepository.findById(projectId);
        if (!project) throw new Error(`Project ${projectId} not found`);

        const storyboard = await storyboardRepository.findLatestByProjectId(projectId);
        if (!storyboard) throw new Error(`Active storyboard for project ${projectId} not found`);

        const scenes = await sceneRepository.findByStoryboardVersionId(storyboard.id);
        if (scenes.length === 0) throw new Error(`No scenes found for storyboard ${storyboard.id}`);

        console.log(`[Job ${job.id}] 🎬 Assembling ${scenes.length} scenes for final Remotion master export...`);
        await storage.ensureBucket();

        const renders = await Promise.all(scenes.map((s) => sceneRepository.findLatestRenderBySceneId(s.id)));
        const renderMap = new Map(renders.filter(Boolean).map((r) => [r!.scene_id, r!]));

        const masterScenes: SceneRenderItem[] = await Promise.all(
          scenes.map(async (s) => {
            const render = renderMap.get(s.id);
            const durationSeconds = render?.audio_duration_seconds || s.estimated_duration_seconds || 6.0;
            const durationInFrames = Math.max(30, Math.round(durationSeconds * 30));

            // Generate signed URLs so Remotion renderer can download without 403 Forbidden
            let narrationAudioUrl = render?.audio_asset_ref || undefined;
            if (narrationAudioUrl && (narrationAudioUrl.startsWith('http') || narrationAudioUrl.includes('/'))) {
              narrationAudioUrl = await storage.getSignedDownloadUrl(narrationAudioUrl);
            }

            let videoAssetUrl = render?.preview_asset_ref || undefined;
            if (videoAssetUrl && (videoAssetUrl.startsWith('http') || videoAssetUrl.includes('/'))) {
              videoAssetUrl = await storage.getSignedDownloadUrl(videoAssetUrl);
            }

            return {
              id: s.id,
              sceneKey: s.scene_key,
              sceneType: s.scene_type,
              componentType: s.scene_type === 'manim' ? 'manim_clip' : ((render?.recipe_or_component as any) || 'title_card'),
              params: render?.generated_code_or_params || {
                title: s.visual_description,
              },
              narrationAudioUrl,
              videoAssetUrl,
              durationInFrames,
              wordTimestamps: render?.word_timestamps || [],
            };
          })
        );

        const masterProps: MasterCompositionProps = {
          scenes: masterScenes,
          aspectRatio: project.aspect_ratio,
          theme: defaultTheme,
          showCaptions: true,
        };

        let lastLoggedProgress = 0;
        const renderResult = await renderMasterToMp4(masterProps, (progress) => {
          const percent = Math.round(progress * 100);
          if (percent >= lastLoggedProgress + 20 || percent === 100) {
            console.log(`[Job ${job.id}] 📹 Rendering Master MP4: ${percent}%`);
            lastLoggedProgress = percent;
          }
        });

        console.log(`[Job ${job.id}] ☁️ Uploading exported video to MinIO storage...`);
        const s3Key = `exports/project_${projectId}_${Date.now()}.mp4`;
        const exportUrl = await storage.uploadFile(s3Key, renderResult.outputPath, 'video/mp4');

        // Clean up temp file
        fs.unlinkSync(renderResult.outputPath);

        if (exportId) {
          await exportRepository.updateStatus(exportId, {
            status: 'ready',
            outputAssetRef: exportUrl,
            fileSizeBytes: renderResult.fileSizeBytes,
            durationSeconds: renderResult.durationSeconds,
          });
        }

        await projectRepository.setExportedAssetRef(projectId, exportUrl);
        await jobRepository.completeJob(job.id, exportUrl);
        console.log(`[Job ${job.id}] 🎉 Master Video successfully exported! URL: ${exportUrl}`);
        break;
      }

      default:
        console.log(`Unknown job type: ${job.job_type}`);
        await jobRepository.completeJob(job.id);
    }
  } catch (error: any) {
    const errorMsg = error?.message || 'Job execution failed';
    console.error(`[Job ${job.id}] ❌ Error processing job:`, errorMsg);
    await jobRepository.failJob(job.id, errorMsg);

    if (job.payload?.exportId) {
      await exportRepository.updateStatus(job.payload.exportId, {
        status: 'failed',
        errorDetail: errorMsg,
      }).catch(() => {});
    }

    if (job.project_id && (job.job_type === 'plan_storyboard' || job.job_type === 'compose_master')) {
      await projectRepository.updateStatus(job.project_id, 'failed').catch(() => {});
    }
  }
}

async function checkAndAdvanceProjectStatus(
  projectId?: string | null,
  storyboardVersionId?: string | null
) {
  if (!projectId || !storyboardVersionId) return;
  try {
    const scenes = await sceneRepository.findByStoryboardVersionId(storyboardVersionId);
    if (scenes.length === 0) return;

    const renders = await Promise.all(scenes.map((s) => sceneRepository.findLatestRenderBySceneId(s.id)));
    const allReady = renders.every((r) => r && r.status === 'ready');

    if (allReady) {
      await projectRepository.updateStatus(projectId, 'scenes_ready');
      console.log(`[Project ${projectId}] 🎬 All ${scenes.length} scenes rendered and ready! Status updated to 'scenes_ready'.`);
    }
  } catch (err) {
    console.warn(`Could not update project status for ${projectId}:`, err);
  }
}

async function cleanupStaleJobs() {
  try {
    const stale = await sql`
      UPDATE jobs
      SET status = 'failed', error = 'Interrupted on worker restart', updated_at = NOW()
      WHERE status = 'processing'
      RETURNING id
    `;
    if (stale.length > 0) {
      console.log(`[Worker Startup] 🛑 Cleared ${stale.length} in-flight job(s) from previous run.`);
    }

    const staleExports = await sql`
      UPDATE exports
      SET status = 'failed', error_detail = 'Export interrupted by worker restart'
      WHERE status = 'rendering'
      RETURNING id
    `;
    if (staleExports.length > 0) {
      console.log(`[Worker Startup] 🔄 Cleaned up ${staleExports.length} stale export(s) left in 'rendering' state.`);
    }
  } catch (err) {
    console.warn('[Worker Startup] Could not cleanup stale jobs/exports:', err);
  }
}

async function startWorkerLoop() {
  await cleanupStaleJobs();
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

process.on('unhandledRejection', (reason) => {
  console.error('[Worker] ⚠️ Unhandled Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Worker] ⚠️ Uncaught Exception:', err);
});

startWorkerLoop().catch((err) => {
  console.error('Fatal worker error:', err);
});
