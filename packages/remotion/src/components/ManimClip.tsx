import React from 'react';
import { OffthreadVideo, staticFile } from 'remotion';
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

  // Handle local vs remote URL
  const resolvedSrc = videoUrl.startsWith('http') ? videoUrl : staticFile(videoUrl);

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
      <OffthreadVideo
        src={resolvedSrc}
        style={{
          width: '100%',
          height: '100%',
          objectFit: isPortrait ? 'contain' : 'cover',
        }}
      />
    </div>
  );
};
