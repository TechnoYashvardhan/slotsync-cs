import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

/* Shared calibrated easing curves — weighted, deliberate, never bouncy/cartoonish */
export const EASE_EXPO = [0.16, 1, 0.3, 1] as const;
export const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;
export const SPRING_TACTILE = { type: 'spring' as const, stiffness: 420, damping: 30, mass: 0.7 };
export const SPRING_FLUID = { type: 'spring' as const, stiffness: 260, damping: 28, mass: 0.9 };

/**
 * Razor-thin scroll progress bar anchored under the sticky masthead.
 */
export const ScrollProgressRail: React.FC = () => {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
      className="pointer-events-none absolute inset-x-0 -bottom-px h-[2px] bg-gradient-to-r from-signal/40 via-signal to-signal/80"
    />
  );
};

/**
 * Pointer-tracking warm spotlight card with subtle 3D spring tilt
 * and tactile press compression. Inspired by Linear / Raycast / Stripe craft.
 */
interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  tilt?: boolean;
  as?: 'button' | 'div' | 'article';
  type?: 'button' | 'submit';
  delay?: number;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  onClick,
  tilt = true,
  as = 'div',
  type = 'button',
  delay = 0,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mouseX = useMotionValue(-999);
  const mouseY = useMotionValue(-999);
  const spotOpacity = useMotionValue(0);

  const rotateXRaw = useMotionValue(0);
  const rotateYRaw = useMotionValue(0);
  const rotateX = useSpring(rotateXRaw, { stiffness: 240, damping: 24 });
  const rotateY = useSpring(rotateYRaw, { stiffness: 240, damping: 24 });

  const spotlightBg = useMotionTemplate`radial-gradient(340px circle at ${mouseX}px ${mouseY}px, rgb(var(--c-signal) / 0.13), transparent 72%)`;
  const borderGlow = useMotionTemplate`radial-gradient(240px circle at ${mouseX}px ${mouseY}px, rgb(var(--c-signal) / 0.42), transparent 68%)`;

  const handleMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseX.set(x);
    mouseY.set(y);
    spotOpacity.set(1);

    if (tilt && window.matchMedia('(pointer: fine)').matches) {
      const px = (x / rect.width - 0.5) * 2;
      const py = (y / rect.height - 0.5) * 2;
      rotateYRaw.set(px * 3.2);
      rotateXRaw.set(-py * 3.2);
    }
  };

  const handleLeave = () => {
    spotOpacity.set(0);
    rotateXRaw.set(0);
    rotateYRaw.set(0);
  };

  const MotionTag =
    as === 'button' ? motion.button : as === 'article' ? motion.article : motion.div;

  return (
    <MotionTag
      ref={cardRef as any}
      type={as === 'button' ? type : undefined}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.55, delay, ease: EASE_EXPO }}
      whileHover={{ y: -3, transition: SPRING_TACTILE }}
      whileTap={onClick ? { scale: 0.985, transition: SPRING_TACTILE } : undefined}
      style={{
        perspective: 900,
        rotateX: tilt ? rotateX : 0,
        rotateY: tilt ? rotateY : 0,
        transformStyle: 'preserve-3d',
      }}
      className={`relative overflow-hidden ${className}`}
    >
      {/* Ambient cursor spotlight fill */}
      <motion.div
        aria-hidden="true"
        style={{ background: spotlightBg, opacity: spotOpacity }}
        transition={{ duration: 0.25 }}
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
      />
      {/* Luminous cursor border ring */}
      <motion.div
        aria-hidden="true"
        style={{
          background: borderGlow,
          opacity: spotOpacity,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          padding: '1px',
        }}
        className="pointer-events-none absolute inset-0 rounded-[inherit] z-10 transition-opacity duration-300"
      />
      <div className="relative z-20 h-full flex flex-col justify-between">{children}</div>
    </MotionTag>
  );
};

/**
 * Editorial word-by-word masked reveal.
 * Each word rises smoothly from below a clean baseline mask with expo easing.
 */
interface MaskedTextRevealProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
}

export const MaskedTextReveal: React.FC<MaskedTextRevealProps> = ({
  text,
  className = '',
  delay = 0.08,
  stagger = 0.042,
}) => {
  const words = text.split(' ');
  return (
    <span className={className} aria-label={text}>
      {words.map((word, i) => (
        <span
          key={`${word}-${i}`}
          aria-hidden="true"
          className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em] mr-[0.26em] last:mr-0"
        >
          <motion.span
            className="inline-block will-change-transform"
            initial={{ y: '108%', opacity: 0.001, rotateZ: 1.2 }}
            animate={{ y: '0%', opacity: 1, rotateZ: 0 }}
            transition={{
              duration: 0.52,
              delay: delay + i * Math.min(stagger, 0.034),
              ease: EASE_EXPO,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
};

/**
 * Scroll-linked vertical parallax wrapper.
 * Adds subtle editorial depth as the user scrolls down the page.
 */
interface ScrollParallaxProps {
  children: React.ReactNode;
  offset?: number;
  className?: string;
}

export const ScrollParallax: React.FC<ScrollParallaxProps> = ({
  children,
  offset = 24,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  const smoothY = useSpring(y, { stiffness: 180, damping: 30 });

  return (
    <motion.div ref={ref} style={{ y: smoothY }} className={className}>
      {children}
    </motion.div>
  );
};

/**
 * Tactile horizontal section divider that draws itself smoothly into view.
 */
export const DrawnRule: React.FC<{ className?: string; delay?: number }> = ({
  className = '',
  delay = 0,
}) => (
  <motion.div
    aria-hidden="true"
    initial={{ scaleX: 0, opacity: 0 }}
    whileInView={{ scaleX: 1, opacity: 1 }}
    viewport={{ once: true, amount: 'some' }}
    transition={{ duration: 0.85, delay, ease: EASE_EXPO }}
    style={{ transformOrigin: '0% 50%' }}
    className={`h-px bg-hairline/[0.14] w-full ${className}`}
  />
);

/**
 * Pressable tactile wrapper for secondary buttons / pills.
 */
export const TactilePress: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    whileHover={{ scale: 1.02 }}
    whileTap={{ scale: 0.96 }}
    transition={SPRING_TACTILE}
    className={`inline-flex ${className}`}
  >
    {children}
  </motion.div>
);
