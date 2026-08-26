import React, { useState } from 'react';
import { Video, staticFile } from 'remotion';
import { RemotionTheme, AspectRatio } from '../types';
import { defaultTheme } from '../theme/tokens';

export interface ManimClipProps {
  videoUrl: string;
  theme?: Partial<RemotionTheme>;
  aspectRatio?: AspectRatio;
}

export const ManimClip: React.FC<ManimClipProps> = ({
  videoUrl,
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const currentTheme = { ...defaultTheme, ...theme };
  const isPortrait = aspectRatio === '9:16';
  const [hasError, setHasError] = useState(false);

  const hasValidVideo =
    typeof videoUrl === 'string' &&
    videoUrl.trim() !== '' &&
    videoUrl.trim() !== '/' &&
    videoUrl.trim() !== '#';

  if (!hasValidVideo || hasError) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: currentTheme.backgroundColor,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          color: currentTheme.textColor,
          fontFamily: currentTheme.fontFamily,
          background: 'radial-gradient(ellipse at center, rgba(30, 41, 59, 0.6) 0%, rgba(9, 9, 11, 0.95) 100%)',
        }}
      >
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            border: `3px solid ${currentTheme.primaryColor}`,
            borderTopColor: 'transparent',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '1rem',
            animation: 'spin 1.5s linear infinite',
          }}
        />
        <div style={{ fontSize: isPortrait ? '1.2rem' : '1.5rem', fontWeight: 'bold', letterSpacing: '-0.02em' }}>
          {hasError ? 'Manim Video Loading...' : 'Manim Animation Rendering...'}
        </div>
        <div style={{ fontSize: '0.85rem', color: currentTheme.secondaryColor, marginTop: '0.5rem', opacity: 0.8 }}>
          Python mathematical visualization
        </div>
      </div>
    );
  }

  // Resolve URL: if external http(s) URL (like MinIO on port 9000), route through Next.js proxy for CORS & range requests
  let resolvedSrc = videoUrl;
  if (videoUrl.startsWith('http://localhost:9000') || videoUrl.startsWith('http://127.0.0.1:9000')) {
    resolvedSrc = `/api/media?url=${encodeURIComponent(videoUrl)}`;
  } else if (!videoUrl.startsWith('http') && !videoUrl.startsWith('/')) {
    resolvedSrc = staticFile(videoUrl);
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: currentTheme.backgroundColor,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <Video
        src={resolvedSrc}
        crossOrigin="anonymous"
        onError={() => setHasError(true)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: isPortrait ? 'contain' : 'cover',
        }}
      />
    </div>
  );
};
