import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { WordTimestamp, RemotionTheme, AspectRatio } from '../types';
import { defaultTheme } from '../theme/tokens';

export interface CaptionsProps {
  timestamps: WordTimestamp[];
  theme?: Partial<RemotionTheme>;
  aspectRatio?: AspectRatio;
}

export const Captions: React.FC<CaptionsProps> = ({
  timestamps = [],
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;
  const currentTheme = { ...defaultTheme, ...theme };
  const isPortrait = aspectRatio === '9:16';

  if (!timestamps || timestamps.length === 0) return null;

  // Find active word index
  const activeWordIndex = timestamps.findIndex(
    (w) => currentTime >= w.start && currentTime <= w.end
  );

  // If no word is currently active, find nearest upcoming or past word within 0.5s window
  let displayIndex = activeWordIndex;
  if (displayIndex === -1) {
    displayIndex = timestamps.findIndex((w) => Math.abs(currentTime - w.start) < 0.4);
  }

  if (displayIndex === -1) return null;

  // Window of words around the active word (show 5 words at a time)
  const windowSize = 5;
  const startIdx = Math.max(0, Math.floor(displayIndex / windowSize) * windowSize);
  const visibleWords = timestamps.slice(startIdx, startIdx + windowSize);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: isPortrait ? '140px' : '60px',
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '0 40px',
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      <div
        style={{
          backgroundColor: 'rgba(23, 21, 20, 0.88)',
          backdropFilter: 'blur(10px)',
          border: `1px solid ${currentTheme.borderColor}55`,
          borderRadius: '16px',
          padding: isPortrait ? '16px 28px' : '14px 32px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: isPortrait ? '10px' : '12px',
          maxWidth: isPortrait ? '90%' : '800px',
          boxShadow: '0 8px 32px rgba(23, 21, 20, 0.3)',
        }}
      >
        {visibleWords.map((item, idx) => {
          const absoluteIndex = startIdx + idx;
          const isActive = absoluteIndex === activeWordIndex;

          return (
            <span
              key={idx}
              style={{
                fontSize: isPortrait ? '30px' : '34px',
                fontWeight: isActive ? 800 : 500,
                color: isActive ? currentTheme.accentColor : '#F7F4EE',
                transform: isActive ? 'scale(1.1)' : 'scale(1)',
                transition: 'all 0.1s ease-out',
                textShadow: isActive ? `0 0 16px ${currentTheme.accentColor}cc` : 'none',
              }}
            >
              {item.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
