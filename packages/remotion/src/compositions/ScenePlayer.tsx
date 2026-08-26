import React from 'react';
import { Audio } from 'remotion';
import { ScenePlayerProps } from '../types';
import { defaultTheme } from '../theme/tokens';
import { resolveMediaUrl } from '../utils/media-url';
import { TitleCard } from '../components/TitleCard';
import { StatCounter } from '../components/StatCounter';
import { BarChart } from '../components/BarChart';
import { KineticText } from '../components/KineticText';
import { SplitComparison } from '../components/SplitComparison';
import { CodeWindow } from '../components/CodeWindow';
import { ProgressRadial } from '../components/ProgressRadial';
import { FeatureGrid } from '../components/FeatureGrid';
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
            targetValue={scene.params.value ?? 100}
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
      case 'split_comparison':
        return (
          <SplitComparison
            heading={scene.params.heading}
            leftTitle={scene.params.leftTitle || 'Before'}
            leftBadge={scene.params.leftBadge}
            leftPoints={scene.params.leftPoints || []}
            rightTitle={scene.params.rightTitle || 'After'}
            rightBadge={scene.params.rightBadge}
            rightPoints={scene.params.rightPoints || []}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
      case 'code_window':
        return (
          <CodeWindow
            title={scene.params.title}
            language={scene.params.language}
            code={scene.params.code || '# code snippet'}
            highlightLines={scene.params.highlightLines}
            caption={scene.params.caption}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
      case 'progress_radial':
        return (
          <ProgressRadial
            label={scene.params.label || 'Progress'}
            targetPercent={scene.params.targetPercent ?? 90}
            subtext={scene.params.subtext}
            metricPrefix={scene.params.metricPrefix}
            metricSuffix={scene.params.metricSuffix}
            aspectRatio={aspectRatio}
            theme={currentTheme}
          />
        );
      case 'feature_grid':
        return (
          <FeatureGrid
            title={scene.params.title}
            subtitle={scene.params.subtitle}
            items={scene.params.items || []}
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

  const audioSrc = resolveMediaUrl(scene.narrationAudioUrl);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {renderVisual()}

      {/* Synchronized Narration Audio */}
      {audioSrc ? <Audio src={audioSrc} /> : null}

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
