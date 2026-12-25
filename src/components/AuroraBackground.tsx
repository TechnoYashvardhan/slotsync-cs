import React from 'react';

interface AuroraBackgroundProps {
  children: React.ReactNode;
  theme?: 'dark' | 'light';
}

/**
 * Calm, distraction-free surface — warm paper grain + soft ambient light.
 * No harsh grids, no corner crosshairs, no neon blobs.
 */
export function AuroraBackground({ children }: AuroraBackgroundProps) {
  return (
    <div className="relative min-h-screen w-full bg-canvas text-ink paper-grain overflow-x-clip">
      {/* Gentle warm wash from top-left like natural window light */}
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 h-[520px] pointer-events-none"
        style={{
          background:
            'radial-gradient(55% 85% at 22% 0%, rgb(var(--c-signal) / 0.055) 0%, transparent 72%)',
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
