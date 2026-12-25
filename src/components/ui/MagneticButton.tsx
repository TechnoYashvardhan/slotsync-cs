import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  children: React.ReactNode;
}

/**
 * Tactile magnetic cursor attraction powered by GSAP quickTo.
 * Automatically disables for coarse pointers (touch) and reduced-motion preferences.
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  strength = 0.24,
  children,
  className = '',
  onMouseMove,
  onMouseLeave,
  ...props
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const xTo = useRef<gsap.QuickToFunc | null>(null);
  const yTo = useRef<gsap.QuickToFunc | null>(null);

  useGSAP(
    () => {
      if (!btnRef.current) return;
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const isFine = window.matchMedia('(pointer: fine)').matches;
      if (prefersReduced || !isFine) return;

      xTo.current = gsap.quickTo(btnRef.current, 'x', { duration: 0.45, ease: 'power3.out' });
      yTo.current = gsap.quickTo(btnRef.current, 'y', { duration: 0.45, ease: 'power3.out' });
    },
    { scope: btnRef }
  );

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (btnRef.current && xTo.current && yTo.current) {
      const rect = btnRef.current.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
      xTo.current(dx);
      yTo.current(dy);
    }
    onMouseMove?.(e);
  };

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    xTo.current?.(0);
    yTo.current?.(0);
    onMouseLeave?.(e);
  };

  return (
    <button
      ref={btnRef}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={className}
      {...props}
    >
      {children}
    </button>
  );
};
