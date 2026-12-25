import React from 'react';
import { motion, useScroll, useTransform, useSpring } from 'motion/react';

interface AuroraBackgroundProps {
  children: React.ReactNode;
  theme?: 'dark' | 'light';
}

/**
 * Calm, tactile atmosphere with gentle scroll-linked ambient light drift.
 * Zero harsh grids, zero neon blobs — feels like sunlit studio paper.
 */
export function AuroraBackground({ children }: AuroraBackgroundProps) {
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });
  const washY = useTransform(smooth, [0, 1], [0, -140]);
  const washScale = useTransform(smooth, [0, 1], [1, 1.18]);
  const secondaryY = useTransform(smooth, [0, 1], [60, -80]);

  return (
    <div className="relative min-h-screen w-full bg-canvas text-ink paper-grain overflow-x-clip">
      {/* Primary drifting warm window light (scroll-linked) */}
      <motion.div
        aria-hidden="true"
        style={{
          y: washY,
          scale: washScale,
          background:
            'radial-gradient(58% 85% at 24% 0%, rgb(var(--c-signal) / 0.085) 0%, transparent 72%)',
        }}
        animate={{
          x: ['-2%', '2.5%', '-2%'],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="fixed inset-x-0 -top-12 h-[560px] pointer-events-none will-change-transform"
      />

      {/* Subtle secondary cool counter-wash for depth */}
      <motion.div
        aria-hidden="true"
        style={{
          y: secondaryY,
          background:
            'radial-gradient(45% 65% at 88% 22%, rgb(var(--c-cobalt) / 0.06) 0%, transparent 70%)',
        }}
        animate={{
          opacity: [0.55, 0.9, 0.55],
        }}
        transition={{
          duration: 14,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="fixed inset-0 pointer-events-none will-change-transform"
      />

      <div className="relative z-10">{children}</div>
    </div>
  );
}
