import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SplitComparisonProps } from '../types';
import { defaultTheme } from '../theme/tokens';

export const SplitComparison: React.FC<SplitComparisonProps> = ({
  heading = 'Comparison',
  leftTitle = 'Traditional Approach',
  leftBadge = 'Before',
  leftPoints = ['Slow convergence', 'High variance', 'Manual parameter tuning'],
  rightTitle = 'Optimized Solution',
  rightBadge = 'After',
  rightPoints = ['Fast learning rate', 'Stable loss reduction', 'Automated optimization'],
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

  const leftCardProgress = spring({
    frame: frame - 8,
    fps,
    config: { damping: 15, mass: 0.9, stiffness: 90 },
  });

  const rightCardProgress = spring({
    frame: frame - 16,
    fps,
    config: { damping: 15, mass: 0.9, stiffness: 90 },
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
        alignItems: 'center',
        justifyContent: 'center',
        padding: isPortrait ? '50px 30px' : '50px 80px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Ambient background glow */}
      <div
        style={{
          position: 'absolute',
          top: '40%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '700px',
          height: '500px',
          background: `radial-gradient(circle, ${currentTheme.primaryColor}18 0%, transparent 70%)`,
          filter: 'blur(70px)',
          pointerEvents: 'none',
        }}
      />

      {/* Heading */}
      {heading && (
        <h2
          style={{
            opacity: headingProgress,
            transform: `translateY(${interpolate(headingProgress, [0, 1], [30, 0])}px)`,
            fontSize: isPortrait ? '34px' : '44px',
            fontWeight: 800,
            letterSpacing: '-0.02em',
            margin: '0 0 32px 0',
            textAlign: 'center',
            background: `linear-gradient(135deg, ${currentTheme.textColor} 0%, ${currentTheme.primaryColor} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          {heading}
        </h2>
      )}

      {/* Two Column Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortrait ? '1fr' : '1fr 1fr',
          gap: isPortrait ? '20px' : '36px',
          width: '100%',
          maxWidth: isPortrait ? '100%' : '1400px',
        }}
      >
        {/* Left Side Card */}
        <div
          style={{
            opacity: leftCardProgress,
            transform: `translateX(${interpolate(leftCardProgress, [0, 1], [-40, 0])}px)`,
            backgroundColor: `${currentTheme.cardBackgroundColor}ee`,
            border: `1px solid ${currentTheme.borderColor}`,
            borderRadius: `${currentTheme.borderRadius + 4}px`,
            padding: isPortrait ? '24px' : '36px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 16px 36px rgba(0,0,0,0.3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ fontSize: isPortrait ? '22px' : '28px', fontWeight: 700, margin: 0, color: currentTheme.textMutedColor }}>
              {leftTitle}
            </h3>
            {leftBadge && (
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  padding: '4px 12px',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  color: '#f87171',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                {leftBadge}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
            {leftPoints.map((point, idx) => {
              const pointDelay = 12 + idx * 4;
              const pointOpacity = interpolate(frame, [pointDelay, pointDelay + 10], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });

              return (
                <div
                  key={idx}
                  style={{
                    opacity: pointOpacity,
                    transform: `translateY(${interpolate(pointOpacity, [0, 1], [10, 0])}px)`,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    fontSize: isPortrait ? '16px' : '20px',
                    color: currentTheme.textColor,
                  }}
                >
                  <span style={{ color: '#ef4444', fontWeight: 800, lineHeight: 1 }}>✕</span>
                  <span>{point}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side Card (Hero Solution) */}
        <div
          style={{
            opacity: rightCardProgress,
            transform: `translateX(${interpolate(rightCardProgress, [0, 1], [40, 0])}px)`,
            backgroundColor: `${currentTheme.cardBackgroundColor}ee`,
            border: `2px solid ${currentTheme.primaryColor}88`,
            borderRadius: `${currentTheme.borderRadius + 4}px`,
            padding: isPortrait ? '24px' : '36px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: `0 20px 48px ${currentTheme.primaryColor}22`,
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ fontSize: isPortrait ? '22px' : '28px', fontWeight: 700, margin: 0, color: currentTheme.textColor }}>
              {rightTitle}
            </h3>
            {rightBadge && (
              <span
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  padding: '4px 12px',
                  borderRadius: '9999px',
                  backgroundColor: `${currentTheme.primaryColor}26`,
                  border: `1px solid ${currentTheme.primaryColor}66`,
                  color: currentTheme.primaryColor,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                {rightBadge}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
            {rightPoints.map((point, idx) => {
              const pointDelay = 20 + idx * 4;
              const pointOpacity = interpolate(frame, [pointDelay, pointDelay + 10], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });

              return (
                <div
                  key={idx}
                  style={{
                    opacity: pointOpacity,
                    transform: `translateY(${interpolate(pointOpacity, [0, 1], [10, 0])}px)`,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px',
                    fontSize: isPortrait ? '16px' : '20px',
                    color: currentTheme.textColor,
                    fontWeight: 500,
                  }}
                >
                  <span style={{ color: currentTheme.primaryColor, fontWeight: 800, lineHeight: 1 }}>✓</span>
                  <span>{point}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
