import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { CodeWindowProps } from '../types';
import { defaultTheme } from '../theme/tokens';

export const CodeWindow: React.FC<CodeWindowProps> = ({
  title = 'algorithm.py',
  language = 'python',
  code = `def gradient_descent(x_init, lr=0.01, epochs=100):\n    x = x_init\n    for epoch in range(epochs):\n        grad = compute_gradient(x)\n        x = x - lr * grad\n    return x`,
  highlightLines = [4, 5],
  caption = 'Core Gradient Update Step',
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTheme = { ...defaultTheme, ...theme };
  const isPortrait = aspectRatio === '9:16';

  const windowProgress = spring({
    frame,
    fps,
    config: { damping: 14, mass: 0.85, stiffness: 95 },
  });

  const lines = code.trim().split('\n');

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
        padding: isPortrait ? '40px 20px' : '60px 80px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background radial highlight */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '800px',
          height: '550px',
          background: `radial-gradient(circle, ${currentTheme.primaryColor}22 0%, transparent 70%)`,
          filter: 'blur(80px)',
          pointerEvents: 'none',
        }}
      />

      {/* Code Editor Window */}
      <div
        style={{
          opacity: windowProgress,
          transform: `translateY(${interpolate(windowProgress, [0, 1], [40, 0])}px) scale(${interpolate(windowProgress, [0, 1], [0.95, 1])})`,
          width: '100%',
          maxWidth: isPortrait ? '100%' : '1100px',
          backgroundColor: '#0d1117',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '16px',
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)',
        }}
      >
        {/* macOS Style Window Titlebar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            backgroundColor: '#161b22',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#ff5f56' }} />
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#ffbd2e' }} />
            <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#27c93f' }} />
          </div>
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#8b949e', fontFamily: 'monospace' }}>
            {title} ({language})
          </span>
          <div style={{ width: '40px' }} />
        </div>

        {/* Code Content */}
        <div
          style={{
            padding: isPortrait ? '20px 14px' : '28px 32px',
            fontFamily: "'Fira Code', 'Cascadia Code', Consolas, Monaco, monospace",
            fontSize: isPortrait ? '15px' : '21px',
            lineHeight: 1.6,
            color: '#e6edf3',
            overflowX: 'hidden',
          }}
        >
          {lines.map((lineText, idx) => {
            const lineNumber = idx + 1;
            const isHighlighted = highlightLines.includes(lineNumber);
            const lineDelay = 10 + idx * 3;
            const lineOpacity = interpolate(frame, [lineDelay, lineDelay + 8], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });

            return (
              <div
                key={idx}
                style={{
                  opacity: lineOpacity,
                  transform: `translateX(${interpolate(lineOpacity, [0, 1], [-15, 0])}px)`,
                  display: 'flex',
                  alignItems: 'center',
                  backgroundColor: isHighlighted ? 'rgba(59, 130, 246, 0.18)' : 'transparent',
                  borderLeft: isHighlighted ? `4px solid ${currentTheme.primaryColor}` : '4px solid transparent',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  margin: '2px 0',
                }}
              >
                <span
                  style={{
                    width: '36px',
                    color: isHighlighted ? currentTheme.primaryColor : '#484f58',
                    userSelect: 'none',
                    fontSize: isPortrait ? '13px' : '16px',
                    fontWeight: isHighlighted ? 700 : 400,
                  }}
                >
                  {lineNumber}
                </span>
                <span style={{ whiteSpace: 'pre', color: isHighlighted ? '#ffffff' : '#c9d1d9' }}>
                  {lineText}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Optional Caption Badge */}
      {caption && (
        <div
          style={{
            marginTop: '28px',
            padding: '8px 24px',
            borderRadius: '9999px',
            backgroundColor: `${currentTheme.primaryColor}22`,
            border: `1px solid ${currentTheme.primaryColor}55`,
            color: currentTheme.primaryColor,
            fontSize: isPortrait ? '16px' : '20px',
            fontWeight: 600,
            opacity: interpolate(frame, [25, 40], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          {caption}
        </div>
      )}
    </div>
  );
};
