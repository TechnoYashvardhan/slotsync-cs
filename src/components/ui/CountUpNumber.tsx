import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

interface CountUpNumberProps {
  value: number;
  suffix?: string;
  duration?: number;
  className?: string;
}

export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  value,
  suffix = '',
  duration = 0.9,
  className = '',
}) => {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        el.textContent = `${value}${suffix}`;
        return;
      }
      const proxy = { n: 0 };
      gsap.to(proxy, {
        n: value,
        duration,
        ease: 'power3.out',
        snap: { n: 1 },
        onUpdate: () => {
          if (ref.current) {
            ref.current.textContent = `${Math.round(proxy.n)}${suffix}`;
          }
        },
      });
    },
    { dependencies: [value, suffix], scope: ref }
  );

  return (
    <span ref={ref} className={`tabular ${className}`}>
      {value}
      {suffix}
    </span>
  );
};
