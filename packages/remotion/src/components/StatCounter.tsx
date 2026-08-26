import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { RemotionTheme, AspectRatio } from '../types';
import { defaultTheme } from '../theme/tokens';

export interface StatCounterProps {
  label: string;
  targetValue: number;
  prefix?: string;
  suffix?: string;
  subtext?: string;
  theme?: Partial<RemotionTheme>;
  aspectRatio?: AspectRatio;
}

export const StatCounter: React.FC<StatCounterProps> = ({
  label,
  targetValue,
  prefix = '',
  suffix = '',
  subtext,
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTheme = { ...defaultTheme, ...theme };

  const animProgress = spring({
    frame,
    fps,
    config: { damping: 18, mass: 1, stiffness: 70 },
  });

  const currentValue = Math.floor(interpolate(animProgress, [0, 1], [0, targetValue]));
  const isPortrait = aspectRatio === '9:16';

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
        alignItems: 'center',
        justifyContent: 'center',
        padding: isPortrait ? '80px 40px' : '100px 140px',
        textAlign: 'center',
        position: 'relative',
      }}
    >
      <div
        style={{
          backgroundColor: currentTheme.cardBackgroundColor,
          border: `1px solid ${currentTheme.primaryColor}33`,
          borderRadius: `${currentTheme.borderRadius * 1.5}px`,
          padding: isPortrait ? '50px 30px' : '60px 80px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          boxShadow: `0 20px 50px rgba(0,0,0,0.5), 0 0 30px ${currentTheme.primaryColor}15`,
          maxWidth: isPortrait ? '90%' : '700px',
          width: '100%',
        }}
      >
        <span
          style={{
            fontSize: isPortrait ? '26px' : '32px',
            fontWeight: 600,
            color: currentTheme.textMutedColor,
            marginBottom: '16px',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}
        >
          {label}
        </span>

        <span
          style={{
            fontSize: isPortrait ? '80px' : '104px',
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: '-0.04em',
            background: `linear-gradient(135deg, ${currentTheme.textColor} 30%, ${currentTheme.accentColor} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            margin: '12px 0',
          }}
        >
          {prefix}
          {currentValue.toLocaleString()}
          {suffix}
        </span>

        {subtext && (
          <span
            style={{
              fontSize: isPortrait ? '22px' : '26px',
              color: currentTheme.textMutedColor,
              marginTop: '12px',
              lineHeight: 1.4,
            }}
          >
            {subtext}
          </span>
        )}
      </div>
    </div>
  );
};
