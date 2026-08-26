import React from 'react';
import { Series, Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { MasterCompositionProps, SceneRenderItem } from '../types';
import { defaultTheme } from '../theme/tokens';
import { ScenePlayer } from './ScenePlayer';

export const MasterComposition: React.FC<MasterCompositionProps> = ({
  scenes = [],
  aspectRatio = '16:9',
  theme = defaultTheme,
  backgroundMusicUrl,
  backgroundMusicVolume = 0.2,
  showCaptions = true,
}) => {
  const currentTheme = { ...defaultTheme, ...theme };
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Background music resolution
  const hasValidMusic =
    typeof backgroundMusicUrl === 'string' &&
    backgroundMusicUrl.trim() !== '' &&
    backgroundMusicUrl.trim() !== '/' &&
    backgroundMusicUrl.trim() !== '#';

  const rawMusicSrc = hasValidMusic
    ? backgroundMusicUrl!.startsWith('http') || backgroundMusicUrl!.startsWith('data:')
      ? backgroundMusicUrl!
      : staticFile(backgroundMusicUrl!)
    : null;

  let musicSrc = rawMusicSrc;
  if (rawMusicSrc && (rawMusicSrc.startsWith('http://localhost:9000') || rawMusicSrc.startsWith('http://127.0.0.1:9000'))) {
    musicSrc = `/api/media?url=${encodeURIComponent(rawMusicSrc)}`;
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: currentTheme.backgroundColor,
        position: 'relative',
      }}
    >
      {/* Scene Series Timeline */}
      <Series>
        {scenes.map((scene, index) => (
          <Series.Sequence
            key={scene.id || index}
            durationInFrames={scene.durationInFrames || 180}
          >
            <ScenePlayer
              scene={{
                ...scene,
                wordTimestamps: showCaptions ? scene.wordTimestamps : [],
              }}
              aspectRatio={aspectRatio}
              theme={currentTheme}
            />
          </Series.Sequence>
        ))}
      </Series>

      {/* Background Music Bed with Ducking */}
      {musicSrc && (
        <Audio
          src={musicSrc}
          volume={(f) => {
            // Audio ducking calculation: keep ambient music subtle
            return backgroundMusicVolume;
          }}
          loop
        />
      )}
    </div>
  );
};
