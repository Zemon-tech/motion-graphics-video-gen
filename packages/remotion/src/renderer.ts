import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';
import { MasterCompositionProps } from './types';

let cachedBundleLocation: string | null = null;
let isBundling = false;
let bundlingPromise: Promise<string> | null = null;

const currentFilePath = typeof __filename !== 'undefined'
  ? __filename
  : fileURLToPath(import.meta.url);
const currentDir = path.dirname(currentFilePath);

export async function getRemotionBundle(): Promise<string> {
  if (cachedBundleLocation && fs.existsSync(cachedBundleLocation)) {
    return cachedBundleLocation;
  }

  if (isBundling && bundlingPromise) {
    return bundlingPromise;
  }

  isBundling = true;
  bundlingPromise = (async () => {
    try {
      const entryPoint = path.resolve(currentDir, './bundle-root.tsx');
      console.log('📦 Bundling Remotion video composition from:', entryPoint);

      const bundleLocation = await bundle({
        entryPoint,
        webpackOverride: (config) => config,
      });

      cachedBundleLocation = bundleLocation;
      console.log('✅ Remotion bundle ready at:', bundleLocation);
      return bundleLocation;
    } finally {
      isBundling = false;
    }
  })();

  return bundlingPromise;
}

export interface RenderResult {
  outputPath: string;
  durationSeconds: number;
  fileSizeBytes: number;
  width: number;
  height: number;
}

export async function renderMasterToMp4(
  props: MasterCompositionProps,
  onProgress?: (progress: number) => void
): Promise<RenderResult> {
  const bundleLocation = await getRemotionBundle();

  console.log('🎬 Selecting Remotion composition for export...');
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'MasterComposition',
    inputProps: props as any,
  });

  const outputDir = path.join(os.tmpdir(), 'ai-video-gen-exports');
  fs.mkdirSync(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, `render_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.mp4`);

  console.log(`🎥 Rendering ${composition.durationInFrames} frames (${(composition.durationInFrames / composition.fps).toFixed(1)}s) to ${outputPath}...`);

  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: 'h264',
    outputLocation: outputPath,
    inputProps: props as any,
    onProgress: ({ progress }) => {
      if (onProgress) onProgress(progress);
    },
  });

  const stats = fs.statSync(outputPath);

  return {
    outputPath,
    durationSeconds: composition.durationInFrames / composition.fps,
    fileSizeBytes: stats.size,
    width: composition.width,
    height: composition.height,
  };
}
