import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ProgressRadialProps } from '../types';
import { defaultTheme } from '../theme/tokens';

export const ProgressRadial: React.FC<ProgressRadialProps> = ({
  label = 'Model Accuracy',
  targetPercent = 94.8,
  subtext = 'Optimized across 10,000 iterations',
  metricPrefix = '',
  metricSuffix = '%',
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTheme = { ...defaultTheme, ...theme };
  const isPortrait = aspectRatio === '9:16';

  const animProgress = spring({
    frame,
    fps,
    config: { damping: 16, mass: 0.9, stiffness: 75 },
  });

  const currentValue = interpolate(animProgress, [0, 1], [0, targetPercent]);

  const radius = isPortrait ? 130 : 160;
  const strokeWidth = isPortrait ? 18 : 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (currentValue / 100) * circumference;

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
        padding: isPortrait ? '60px 30px' : '60px 80px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background radial glow */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '600px',
          height: '600px',
          background: `radial-gradient(circle, ${currentTheme.primaryColor}22 0%, transparent 70%)`,
          filter: 'blur(80px)',
          pointerEvents: 'none',
        }}
      />

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg
          width={(radius + strokeWidth) * 2}
          height={(radius + strokeWidth) * 2}
          style={{ transform: 'rotate(-90deg)' }}
        >
          {/* Background Track */}
          <circle
            cx={radius + strokeWidth}
            cy={radius + strokeWidth}
            r={radius}
            fill="transparent"
            stroke={currentTheme.borderColor}
            strokeWidth={strokeWidth}
            opacity={0.3}
          />
          {/* Animated Value Arc */}
          <circle
            cx={radius + strokeWidth}
            cy={radius + strokeWidth}
            r={radius}
            fill="transparent"
            stroke={currentTheme.primaryColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{
              filter: `drop-shadow(0 0 12px ${currentTheme.primaryColor}88)`,
            }}
          />
        </svg>

        {/* Center Metric Display */}
        <div
          style={{
            position: 'absolute',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontSize: isPortrait ? '48px' : '64px',
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: currentTheme.textColor,
            }}
          >
            {metricPrefix}
            {currentValue.toFixed(currentPercentDecimals(targetPercent))}
            {metricSuffix}
          </span>
          <span
            style={{
              fontSize: isPortrait ? '14px' : '18px',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: currentTheme.primaryColor,
              marginTop: '4px',
            }}
          >
            {label}
          </span>
        </div>
      </div>

      {subtext && (
        <p
          style={{
            opacity: interpolate(animProgress, [0.3, 1], [0, 1]),
            transform: `translateY(${interpolate(animProgress, [0, 1], [20, 0])}px)`,
            fontSize: isPortrait ? '18px' : '22px',
            color: currentTheme.textMutedColor,
            textAlign: 'center',
            maxWidth: '650px',
            marginTop: '36px',
          }}
        >
          {subtext}
        </p>
      )}
    </div>
  );
};

function currentPercentDecimals(target: number): number {
  return Number.isInteger(target) ? 0 : 1;
}
