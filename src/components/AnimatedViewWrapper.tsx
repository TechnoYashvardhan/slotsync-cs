import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface AnimatedViewWrapperProps {
  viewKey: string;
  children: React.ReactNode;
}

export function AnimatedViewWrapper({ viewKey, children }: AnimatedViewWrapperProps) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={viewKey}
        initial={{ opacity: 0, y: 12 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
        }}
        exit={{
          opacity: 0,
          y: -8,
          transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
        }}
        className="w-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
