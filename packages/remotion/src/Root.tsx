import React from 'react';
import { Composition } from 'remotion';
import { MasterComposition } from './compositions/MasterComposition';
import { ScenePlayer } from './compositions/ScenePlayer';
import { defaultTheme } from './theme/tokens';
import { loadFont } from '@remotion/google-fonts/DMSans';
import { MasterCompositionProps, ScenePlayerProps } from './types';

// Load DM Sans font with optimal weights and latin subset
loadFont('normal', {
  weights: ['400', '500', '600', '700', '800'],
  subsets: ['latin'],
  ignoreTooManyRequestsWarning: true,
});

export const Root: React.FC = () => {
  return (
    <>
      <Composition
        id="MasterComposition"
        component={MasterComposition as any}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          scenes: [],
          aspectRatio: '16:9' as const,
          theme: defaultTheme,
          showCaptions: true,
        }}
        calculateMetadata={async ({ props }: any) => {
          const isPortrait = props?.aspectRatio === '9:16';
          const totalFrames = (props?.scenes || []).reduce(
            (acc: number, scene: any) => acc + (scene.durationInFrames || 180),
            0
          );
          return {
            durationInFrames: Math.max(30, totalFrames),
            width: isPortrait ? 1080 : 1920,
            height: isPortrait ? 1920 : 1080,
            fps: 30,
          };
        }}
      />
      <Composition
        id="ScenePlayer"
        component={ScenePlayer as any}
        durationInFrames={180}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          scene: {
            id: 'default',
            sceneKey: 'scene_01',
            sceneType: 'remotion' as const,
            componentType: 'title_card',
            params: { title: 'Scene Preview' },
          },
          aspectRatio: '16:9' as const,
          theme: defaultTheme,
        }}
        calculateMetadata={async ({ props }: any) => {
          const isPortrait = props?.aspectRatio === '9:16';
          const frames = props?.scene?.durationInFrames || 180;
          return {
            durationInFrames: Math.max(30, frames),
            width: isPortrait ? 1080 : 1920,
            height: isPortrait ? 1920 : 1080,
            fps: 30,
          };
        }}
      />
    </>
  );
};
