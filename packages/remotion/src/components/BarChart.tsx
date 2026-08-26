import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { RemotionTheme, AspectRatio } from '../types';
import { defaultTheme } from '../theme/tokens';

export interface BarChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

export interface BarChartProps {
  title: string;
  data: BarChartDataPoint[];
  maxValue?: number;
  theme?: Partial<RemotionTheme>;
  aspectRatio?: AspectRatio;
}

export const BarChart: React.FC<BarChartProps> = ({
  title,
  data = [],
  maxValue,
  theme = defaultTheme,
  aspectRatio = '16:9',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTheme = { ...defaultTheme, ...theme };
  const isPortrait = aspectRatio === '9:16';

  const computedMax = maxValue || Math.max(...data.map((d) => d.value), 10);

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
        padding: isPortrait ? '80px 40px' : '80px 120px',
        position: 'relative',
      }}
    >
      <h2
        style={{
          fontSize: isPortrait ? '44px' : '52px',
          fontWeight: 800,
          marginBottom: isPortrait ? '50px' : '60px',
          textAlign: 'center',
          letterSpacing: '-0.02em',
        }}
      >
        {title}
      </h2>

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: isPortrait ? '24px' : '48px',
          height: isPortrait ? '450px' : '420px',
          width: '100%',
          maxWidth: isPortrait ? '90%' : '900px',
          borderBottom: `2px solid ${currentTheme.textMutedColor}44`,
          paddingBottom: '16px',
        }}
      >
        {data.map((item, idx) => {
          const barProgress = spring({
            frame: frame - idx * 6,
            fps,
            config: { damping: 14, mass: 0.8, stiffness: 100 },
          });

          const currentHeightPercent = (item.value / computedMax) * 100 * barProgress;
          const barColor = item.color || (idx % 2 === 0 ? currentTheme.primaryColor : currentTheme.secondaryColor);

          return (
            <div
              key={idx}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                height: '100%',
                justifyContent: 'flex-end',
              }}
            >
              {/* Value Label */}
              <span
                style={{
                  fontSize: isPortrait ? '22px' : '26px',
                  fontWeight: 700,
                  color: currentTheme.textColor,
                  marginBottom: '10px',
                  opacity: barProgress,
                }}
              >
                {Math.round(item.value * barProgress)}
              </span>

              {/* Bar */}
              <div
                style={{
                  width: '100%',
                  maxWidth: isPortrait ? '65px' : '100px',
                  height: `${currentHeightPercent}%`,
                  backgroundColor: barColor,
                  borderRadius: '12px 12px 0 0',
                  boxShadow: `0 0 20px ${barColor}44`,
                  background: `linear-gradient(180deg, ${barColor} 0%, ${barColor}cc 100%)`,
                }}
              />

              {/* X Axis Label */}
              <span
                style={{
                  fontSize: isPortrait ? '20px' : '24px',
                  fontWeight: 600,
                  color: currentTheme.textMutedColor,
                  marginTop: '16px',
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
