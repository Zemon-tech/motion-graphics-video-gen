import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { FeatureGridProps } from '../types';
import { defaultTheme } from '../theme/tokens';

export const FeatureGrid: React.FC<FeatureGridProps> = ({
  title = 'Core Principles',
  subtitle = 'Three fundamental pillars powering convergence',
  items = [
    { title: 'Step Size Tuning', description: 'Controls the learning rate per iteration to avoid divergence', badge: '01' },
    { title: 'Momentum Vector', description: 'Accelerates gradient descent in the relevant direction', badge: '02' },
    { title: 'Loss Minimization', description: 'Iteratively navigates parameters toward global minimum', badge: '03' },
  ],
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTheme = { ...defaultTheme, ...theme };
  const isPortrait = aspectRatio === '9:16';

  const titleProgress = spring({
    frame,
    fps,
    config: { damping: 14, mass: 0.8, stiffness: 100 },
  });

  const columns = isPortrait ? 1 : Math.min(items.length, 3);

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
        padding: isPortrait ? '40px 24px' : '60px 80px',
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
          width: '750px',
          height: '500px',
          background: `radial-gradient(circle, ${currentTheme.primaryColor}18 0%, transparent 70%)`,
          filter: 'blur(75px)',
          pointerEvents: 'none',
        }}
      />

      {/* Header */}
      {title && (
        <div style={{ textAlign: 'center', marginBottom: isPortrait ? '24px' : '40px' }}>
          <h2
            style={{
              opacity: titleProgress,
              transform: `translateY(${interpolate(titleProgress, [0, 1], [30, 0])}px)`,
              fontSize: isPortrait ? '32px' : '44px',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              margin: 0,
              background: `linear-gradient(135deg, ${currentTheme.textColor} 0%, ${currentTheme.primaryColor} 100%)`,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            {title}
          </h2>
          {subtitle && (
            <p
              style={{
                opacity: interpolate(frame, [8, 20], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
                fontSize: isPortrait ? '16px' : '20px',
                color: currentTheme.textMutedColor,
                marginTop: '8px',
                marginBottom: 0,
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Grid Container */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
          gap: isPortrait ? '16px' : '24px',
          width: '100%',
          maxWidth: isPortrait ? '100%' : '1350px',
        }}
      >
        {items.map((item, idx) => {
          const cardDelay = 10 + idx * 6;
          const cardProgress = spring({
            frame: frame - cardDelay,
            fps,
            config: { damping: 14, mass: 0.85, stiffness: 90 },
          });

          return (
            <div
              key={idx}
              style={{
                opacity: cardProgress,
                transform: `translateY(${interpolate(cardProgress, [0, 1], [40, 0])}px)`,
                backgroundColor: `${currentTheme.cardBackgroundColor}f0`,
                border: `1px solid ${currentTheme.borderColor}`,
                borderRadius: `${currentTheme.borderRadius + 4}px`,
                padding: isPortrait ? '20px' : '28px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                boxShadow: '0 12px 30px rgba(0, 0, 0, 0.25)',
                position: 'relative',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '8px',
                    backgroundColor: `${currentTheme.primaryColor}22`,
                    color: currentTheme.primaryColor,
                    fontFamily: 'monospace',
                  }}
                >
                  {item.badge || `0${idx + 1}`}
                </span>
              </div>

              <h3
                style={{
                  fontSize: isPortrait ? '20px' : '24px',
                  fontWeight: 700,
                  margin: 0,
                  color: currentTheme.textColor,
                }}
              >
                {item.title}
              </h3>

              <p
                style={{
                  fontSize: isPortrait ? '14px' : '17px',
                  color: currentTheme.textMutedColor,
                  lineHeight: 1.5,
                  margin: 0,
                }}
              >
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
