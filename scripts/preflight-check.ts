import { sql, storage, loadEnv, getEnv } from '@workspace/db';
import { callOpenRouterStructured, getOpenRouterApiKey, getOpenRouterModel } from '../apps/web/lib/openrouter';
import { generateSpeechWithTimestamps, getElevenLabsApiKey, getElevenLabsVoiceId } from '../apps/web/lib/elevenlabs';
import { manimClient, getManimWorkerUrl } from '../apps/web/lib/manim-client';

import { defaultTheme } from '@workspace/remotion';
import { renderMasterToMp4 } from '@workspace/remotion/renderer';

loadEnv();

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  details?: any;
  durationMs: number;
}

const results: TestResult[] = [];

function printHeader(title: string) {
  console.log(`\n======================================================`);
  console.log(`🔍 ${title}`);
  console.log(`======================================================`);
}

async function runTest(name: string, testFn: () => Promise<string>): Promise<boolean> {
  const start = Date.now();
  process.stdout.write(`⏳ Testing ${name}... `);
  try {
    const msg = await testFn();
    const duration = Date.now() - start;
    console.log(`\x1b[32m✅ PASSED\x1b[0m (${duration}ms)\n   ↳ ${msg}`);
    results.push({ name, passed: true, message: msg, durationMs: duration });
    return true;
  } catch (error: any) {
    const duration = Date.now() - start;
    const errorMsg = error?.message || String(error);
    console.log(`\x1b[31m❌ FAILED\x1b[0m (${duration}ms)\n   ↳ \x1b[31m${errorMsg}\x1b[0m`);
    results.push({ name, passed: false, message: errorMsg, durationMs: duration });
    return false;
  }
}

async function main() {
  printHeader('AI MOTION VIDEO GENERATOR — PREFLIGHT DIAGNOSTICS');
  console.log(`Environment:`);
  console.log(`- DB Host:        ${getEnv('UBUNTU_HOST_IP', 'localhost')}`);
  console.log(`- MinIO Endpoint: ${getEnv('MINIO_ENDPOINT', 'http://localhost:9000')}`);
  console.log(`- Manim Worker:   ${getManimWorkerUrl()}`);
  console.log(`- OpenRouter:     ${getOpenRouterModel()} (${getOpenRouterApiKey() ? 'Key Set' : 'Key Missing'})`);
  console.log(`- ElevenLabs:     Voice ${getElevenLabsVoiceId()} (${getElevenLabsApiKey() ? 'Key Set' : 'Key Missing'})`);
  console.log(`------------------------------------------------------\n`);

  // 1. PostgreSQL Test
  await runTest('1. PostgreSQL Database & Schema', async () => {
    const rows = await sql`SELECT 1 as connected`;
    if (!rows || rows.length === 0) throw new Error('Database returned empty query result');

    const tables = await sql`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('projects', 'scenes', 'scene_renders', 'jobs', 'storyboard_versions', 'exports')
    `;
    const tableNames = (tables as any[]).map((t) => t.table_name);
    const required = ['projects', 'scenes', 'scene_renders', 'jobs', 'storyboard_versions', 'exports'];
    const missing = required.filter((r) => !tableNames.includes(r));

    if (missing.length > 0) {
      throw new Error(`Missing database tables: ${missing.join(', ')}. Run 'npm run db:migrate' to create schema.`);
    }

    return `Connected to Postgres. All ${tableNames.length} core tables verified.`;
  });

  // 2. MinIO S3 Test
  await runTest('2. MinIO S3 Object Storage', async () => {
    const testKey = `test/preflight_${Date.now()}.txt`;
    const testBuffer = Buffer.from(`Preflight diagnostic test at ${new Date().toISOString()}`, 'utf-8');

    const publicUrl = await storage.uploadBuffer(testKey, testBuffer, 'text/plain');
    if (!publicUrl) throw new Error('Failed to obtain public URL from storage upload');

    // Clean up test object
    await storage.deleteObject(testKey).catch(() => {});

    return `Bucket verified & write test successful. Public URL: ${publicUrl}`;
  });

  // 3. Manim Worker Microservice Health Test
  await runTest('3. Manim Microservice Health', async () => {
    const url = getManimWorkerUrl();
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`Manim worker returned HTTP ${res.status}: ${await res.text()}`);
    const json = await res.json();
    return `Manim worker is healthy (version: ${json.version || '0.1.0'}, output_dir: ${json.output_dir})`;
  });

  // 4. Manim Recipe Render Test (Function Graph & Tangent Line)
  await runTest('4. Manim Python Render Engine (Recipe Test)', async () => {
    const renderRes = await manimClient.renderRecipe(
      'function_graph',
      {
        title: 'Diagnostic Test Graph',
        function: 'x**2 - 1',
        x_min: -2,
        x_max: 2,
        show_tangent: true,
      },
      3.0,
      '16:9',
      'l' // Low quality for rapid test execution
    );

    if (!renderRes.success) {
      throw new Error(`Manim rendering failed (If you recently updated recipe files, run 'docker compose restart manim-worker' in WSL/Ubuntu):\n${renderRes.stderr || renderRes.error}`);
    }

    return `Manim rendered 3.0s test video successfully: ${renderRes.video_url || renderRes.local_path}`;
  });

  // 5. OpenRouter LLM Structured Output Test
  await runTest('5. OpenRouter LLM API & Structured Outputs', async () => {
    const key = getOpenRouterApiKey();
    if (!key) throw new Error('OPENROUTER_API_KEY is not set in .env');

    const model = getOpenRouterModel();
    const schema = {
      type: 'object',
      properties: {
        status: { type: 'string' },
        message: { type: 'string' },
      },
      required: ['status', 'message'],
      additionalProperties: false,
    };

    const res = await callOpenRouterStructured<{ status: string; message: string }>(
      [{ role: 'user', content: 'Output status="ready" and message="OpenRouter test passed"' }],
      'preflight_test',
      schema,
      model
    );

    if (!res.success || !res.data) {
      throw new Error(res.error || 'OpenRouter returned invalid response');
    }

    return `Model '${model}' responded successfully: status=${res.data.status}, message="${res.data.message}"`;
  });

  // 6. ElevenLabs TTS Alignment Test
  await runTest('6. ElevenLabs Text-to-Speech API', async () => {
    const key = getElevenLabsApiKey();
    if (!key) throw new Error('ELEVENLABS_API_KEY is not set in .env');

    const voiceId = getElevenLabsVoiceId();
    const res = await generateSpeechWithTimestamps('Diagnostics test passed', voiceId);

    if (!res.audioBuffer || res.audioBuffer.length === 0) {
      throw new Error('ElevenLabs returned empty audio buffer');
    }

    return `TTS generated ${(res.audioBuffer.length / 1024).toFixed(1)} KB audio with ${res.wordTimestamps.length} word timestamps (voice_id: ${voiceId})`;
  });

  // 7. Remotion Server-Side MP4 Render Engine
  await runTest('7. Remotion MP4 Server-Side Renderer', async () => {
    const renderRes = await renderMasterToMp4({
      scenes: [
        {
          id: 'test_scene',
          sceneKey: 'scene_01',
          sceneType: 'remotion',
          componentType: 'title_card',
          params: { title: 'Diagnostic Render Test' },
          durationInFrames: 30, // 1 second test
        },
      ],
      aspectRatio: '16:9',
      theme: defaultTheme,
      showCaptions: false,
    });

    if (!renderRes.outputPath) {
      throw new Error('Remotion renderer did not produce an output file');
    }

    return `Remotion rendered 1.0s MP4 (${(renderRes.fileSizeBytes / 1024).toFixed(1)} KB) successfully`;
  });

  // Summary
  printHeader('DIAGNOSTICS SUMMARY');
  const allPassed = results.every((r) => r.passed);
  results.forEach((r) => {
    const icon = r.passed ? '✅' : '❌';
    console.log(`${icon} ${r.name.padEnd(45)} [${r.durationMs}ms]`);
  });

  console.log(`\n------------------------------------------------------`);
  if (allPassed) {
    console.log(`\x1b[32m🎉 ALL SYSTEMS READY! You are ready to generate AI Motion Videos.\x1b[0m\n`);
    process.exit(0);
  } else {
    const failedCount = results.filter((r) => !r.passed).length;
    console.log(`\x1b[31m⚠️  ${failedCount} CHECK(S) FAILED. Please review the errors above before running generation.\x1b[0m\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\nFatal preflight error:', err);
  process.exit(1);
});
