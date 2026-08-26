import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { RemotionTheme, AspectRatio } from '../types';
import { defaultTheme } from '../theme/tokens';

export interface KineticTextProps {
  heading: string;
  points: string[];
  theme?: Partial<RemotionTheme>;
  aspectRatio?: AspectRatio;
}

export const KineticText: React.FC<KineticTextProps> = ({
  heading,
  points = [],
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTheme = { ...defaultTheme, ...theme };
  const isPortrait = aspectRatio === '9:16';

  const headingProgress = spring({
    frame,
    fps,
    config: { damping: 14, mass: 0.8, stiffness: 100 },
  });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: currentTheme.backgroundColor,
        color: currentTheme.textColor,
        fontFamily: currentTheme.fontFamily,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: isPortrait ? '80px 48px' : '90px 140px',
        position: 'relative',
      }}
    >
      <h2
        style={{
          opacity: headingProgress,
          transform: `translateY(${interpolate(headingProgress, [0, 1], [30, 0])}px)`,
          fontSize: isPortrait ? '48px' : '58px',
          fontWeight: 800,
          marginBottom: isPortrait ? '40px' : '48px',
          letterSpacing: '-0.03em',
          color: currentTheme.primaryColor,
        }}
      >
        {heading}
      </h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: isPortrait ? '24px' : '32px', width: '100%' }}>
        {points.map((point, index) => {
          const pointProgress = spring({
            frame: frame - (12 + index * 10),
            fps,
            config: { damping: 14, mass: 0.8, stiffness: 90 },
          });

          return (
            <div
              key={index}
              style={{
                opacity: pointProgress,
                transform: `translateX(${interpolate(pointProgress, [0, 1], [40, 0])}px)`,
                display: 'flex',
                alignItems: 'center',
                gap: '20px',
              }}
            >
              <div
                style={{
                  width: isPortrait ? '14px' : '16px',
                  height: isPortrait ? '14px' : '16px',
                  borderRadius: '50%',
                  backgroundColor: currentTheme.accentColor,
                  flexShrink: 0,
                  boxShadow: `0 0 12px ${currentTheme.accentColor}`,
                }}
              />
              <span
                style={{
                  fontSize: isPortrait ? '28px' : '34px',
                  fontWeight: 500,
                  lineHeight: 1.35,
                  color: currentTheme.textColor,
                }}
              >
                {point}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
