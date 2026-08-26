import React from 'react';
import { Audio, staticFile } from 'remotion';
import { ScenePlayerProps } from '../types';
import { defaultTheme } from '../theme/tokens';
import { TitleCard } from '../components/TitleCard';
import { StatCounter } from '../components/StatCounter';
import { BarChart } from '../components/BarChart';
import { KineticText } from '../components/KineticText';
import { ManimClip } from '../components/ManimClip';
import { Captions } from '../components/Captions';

export const ScenePlayer: React.FC<ScenePlayerProps> = ({
  scene,
  aspectRatio = '16:9',
  theme = defaultTheme,
}) => {
  const currentTheme = { ...defaultTheme, ...theme };

  // Render correct component based on type
  const renderVisual = () => {
    if (scene.sceneType === 'manim') {
      return (
        <ManimClip
          videoUrl={scene.videoAssetUrl || ''}
          aspectRatio={aspectRatio}
          theme={currentTheme}
        />
      );
    }

    switch (scene.componentType) {
      case 'title_card':
        return (
          <TitleCard
            title={scene.params.title || 'Title'}
            subtitle={scene.params.subtitle}
            badge={scene.params.badge}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
      case 'stat_counter':
        return (
          <StatCounter
            label={scene.params.label || 'Metric'}
            targetValue={scene.params.value || 100}
            prefix={scene.params.prefix}
            suffix={scene.params.suffix}
            subtext={scene.params.subtext}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
      case 'bar_chart':
        return (
          <BarChart
            title={scene.params.title || 'Chart'}
            data={scene.params.data || []}
            maxValue={scene.params.maxValue}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
      case 'kinetic_text':
        return (
          <KineticText
            heading={scene.params.heading || 'Key Points'}
            points={scene.params.points || []}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
      default:
        return (
          <TitleCard
            title={scene.params.title || 'Scene'}
            subtitle={scene.params.subtitle || ''}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
    }
  };

  const hasValidAudio =
    typeof scene.narrationAudioUrl === 'string' &&
    scene.narrationAudioUrl.trim() !== '' &&
    scene.narrationAudioUrl.trim() !== '/' &&
    scene.narrationAudioUrl.trim() !== '#';

  const rawAudioSrc = hasValidAudio
    ? scene.narrationAudioUrl!.startsWith('http') || scene.narrationAudioUrl!.startsWith('data:')
      ? scene.narrationAudioUrl!
      : staticFile(scene.narrationAudioUrl!)
    : null;

  let audioSrc = rawAudioSrc;
  if (rawAudioSrc && (rawAudioSrc.startsWith('http://localhost:9000') || rawAudioSrc.startsWith('http://127.0.0.1:9000'))) {
    audioSrc = `/api/media?url=${encodeURIComponent(rawAudioSrc)}`;
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {renderVisual()}

      {/* Synchronized Narration Audio */}
      {audioSrc && <Audio src={audioSrc} />}

      {/* Captions Overlay */}
      {scene.wordTimestamps && scene.wordTimestamps.length > 0 && (
        <Captions
          timestamps={scene.wordTimestamps}
          aspectRatio={aspectRatio}
          theme={currentTheme}
        />
      )}
    </div>
  );
};
