'use client';

import React from 'react';
import { Player, PlayerRef } from '@remotion/player';
import { MasterComposition } from './compositions/MasterComposition';
import { ScenePlayer } from './compositions/ScenePlayer';
import { MasterCompositionProps, ScenePlayerProps, AspectRatio } from './types';

export interface VideoPlayerProps {
  props: MasterCompositionProps;
  aspectRatio?: AspectRatio;
  autoPlay?: boolean;
  loop?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  props,
  aspectRatio = '16:9',
  autoPlay = false,
  loop = false,
  className,
  style,
}) => {
  const isPortrait = aspectRatio === '9:16';
  const compositionWidth = isPortrait ? 1080 : 1920;
  const compositionHeight = isPortrait ? 1920 : 1080;

  const totalFrames = props.scenes.reduce(
    (acc, scene) => acc + (scene.durationInFrames || 180),
    0
  );

  return (
    <Player
      acknowledgeRemotionLicense
      component={MasterComposition as React.ComponentType<any>}
      inputProps={props}
      durationInFrames={Math.max(1, totalFrames)}
      fps={30}
      compositionWidth={compositionWidth}
      compositionHeight={compositionHeight}
      style={{
        width: '100%',
        aspectRatio: isPortrait ? '9/16' : '16/9',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
        ...style,
      }}
      className={className}
      controls
      autoPlay={autoPlay}
      loop={loop}
      errorFallback={({ error }) => (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#171514] text-[#F7F4EE] p-6 text-center">
          <div className="text-[#C68A34] font-semibold mb-2 font-mono text-sm">Video Preview Unavailable</div>
          <div className="text-xs text-[#7E7A74] max-w-sm font-mono">{error.message}</div>
        </div>
      )}
    />
  );
};

export interface SingleScenePlayerProps {
  props: ScenePlayerProps;
  durationInFrames?: number;
  aspectRatio?: AspectRatio;
  autoPlay?: boolean;
  loop?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export const SingleScenePlayer: React.FC<SingleScenePlayerProps> = ({
  props,
  durationInFrames = 180,
  aspectRatio = '16:9',
  autoPlay = false,
  loop = true,
  className,
  style,
}) => {
  const isPortrait = aspectRatio === '9:16';
  const compositionWidth = isPortrait ? 1080 : 1920;
  const compositionHeight = isPortrait ? 1920 : 1080;

  return (
    <Player
      acknowledgeRemotionLicense
      component={ScenePlayer as React.ComponentType<any>}
      inputProps={props}
      durationInFrames={durationInFrames}
      fps={30}
      compositionWidth={compositionWidth}
      compositionHeight={compositionHeight}
      style={{
        width: '100%',
        aspectRatio: isPortrait ? '9/16' : '16/9',
        borderRadius: '12px',
        overflow: 'hidden',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
        ...style,
      }}
      className={className}
      controls
      autoPlay={autoPlay}
      loop={loop}
      errorFallback={({ error }) => (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#171514] text-[#F7F4EE] p-6 text-center">
          <div className="text-[#C68A34] font-semibold mb-2 font-mono text-sm">Scene Preview Unavailable</div>
          <div className="text-xs text-[#7E7A74] max-w-sm font-mono">{error.message}</div>
        </div>
      )}
    />
  );
};
