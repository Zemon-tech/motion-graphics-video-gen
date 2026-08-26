import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { RemotionTheme, AspectRatio } from '../types';
import { defaultTheme } from '../theme/tokens';

export interface TitleCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  theme?: Partial<RemotionTheme>;
  aspectRatio?: AspectRatio;
}

export const TitleCard: React.FC<TitleCardProps> = ({
  title,
  subtitle,
  badge,
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTheme = { ...defaultTheme, ...theme };

  const titleProgress = spring({
    frame,
    fps,
    config: { damping: 14, mass: 0.8, stiffness: 100 },
  });

  const subtitleProgress = spring({
    frame: frame - 10,
    fps,
    config: { damping: 14, mass: 0.8, stiffness: 90 },
  });

  const badgeOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: 'clamp',
    extrapolateLeft: 'clamp',
  });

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
        overflow: 'hidden',
      }}
    >
      {/* Background subtle glowing radial gradient */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: isPortrait ? '600px' : '900px',
          height: isPortrait ? '600px' : '600px',
          background: `radial-gradient(circle, ${currentTheme.primaryColor}22 0%, transparent 70%)`,
          filter: 'blur(60px)',
          pointerEvents: 'none',
        }}
      />

      {badge && (
        <div
          style={{
            opacity: badgeOpacity,
            transform: `scale(${interpolate(badgeOpacity, [0, 1], [0.9, 1])})`,
            marginBottom: isPortrait ? '24px' : '32px',
            padding: '8px 20px',
            borderRadius: '9999px',
            backgroundColor: `${currentTheme.primaryColor}26`,
            border: `1px solid ${currentTheme.primaryColor}55`,
            color: currentTheme.primaryColor,
            fontSize: isPortrait ? '24px' : '28px',
            fontWeight: 600,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
          }}
        >
          {badge}
        </div>
      )}

      <h1
        style={{
          opacity: titleProgress,
          transform: `translateY(${interpolate(titleProgress, [0, 1], [40, 0])}px)`,
          fontSize: isPortrait ? '56px' : '72px',
          fontWeight: 800,
          lineHeight: 1.15,
          letterSpacing: '-0.03em',
          maxWidth: isPortrait ? '90%' : '85%',
          margin: 0,
          background: `linear-gradient(135deg, ${currentTheme.textColor} 0%, ${currentTheme.primaryColor} 100%)`,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        {title}
      </h1>

      {subtitle && (
        <p
          style={{
            opacity: subtitleProgress,
            transform: `translateY(${interpolate(subtitleProgress, [0, 1], [30, 0])}px)`,
            fontSize: isPortrait ? '28px' : '36px',
            fontWeight: 400,
            lineHeight: 1.4,
            color: currentTheme.textMutedColor,
            maxWidth: isPortrait ? '90%' : '75%',
            marginTop: isPortrait ? '24px' : '32px',
            marginBottom: 0,
          }}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
};
