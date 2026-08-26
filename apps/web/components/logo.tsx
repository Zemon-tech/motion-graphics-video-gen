'use client';

import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
}

export function Logo({ size = 32, className = '', showText = true }: LogoProps) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div
        className="relative flex items-center justify-center rounded-xl bg-card border border-border shadow-sm overflow-hidden"
        style={{ width: size, height: size }}
      >
        <svg
          width={size * 0.75}
          height={size * 0.75}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Bottom Layer / Path (Deep Teal) */}
          <rect
            x="3"
            y="7"
            width="12"
            height="12"
            rx="2.5"
            fill="#2B6F6A"
            fillOpacity="0.85"
            stroke="currentColor"
            strokeWidth="0.8"
            className="text-border"
          />
          {/* Top Layer / Path (Accent Ochre Gold) */}
          <rect
            x="9"
            y="3"
            width="12"
            height="12"
            rx="2.5"
            fill="#C68A34"
            fillOpacity="0.9"
            stroke="currentColor"
            strokeWidth="0.8"
            className="text-border"
          />
          {/* Geometric Center Node */}
          <circle cx="12" cy="12" r="2.2" fill="#F7F4EE" className="dark:fill-[#171514]" />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col">
          <span className="font-bold text-sm tracking-tight text-foreground flex items-center gap-1.5">
            MotionForge
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 font-medium">
              Studio
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
