import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE_EXPO } from './ui/MotionCraft';

interface AnimatedViewWrapperProps {
  viewKey: string;
  children: React.ReactNode;
}

/**
 * Weighted editorial view transition: crisp lift + subtle scale + opacity.
 * Feels like laying a fresh drafting sheet onto a studio desk.
 */
export function AnimatedViewWrapper({ viewKey, children }: AnimatedViewWrapperProps) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={viewKey}
        initial={{ opacity: 0, y: 12, scale: 0.992 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.28, ease: EASE_EXPO },
        }}
        exit={{
          opacity: 0,
          y: -6,
          scale: 0.996,
          transition: { duration: 0.12, ease: [0.4, 0, 1, 1] },
        }}
        className="w-full will-change-transform"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
