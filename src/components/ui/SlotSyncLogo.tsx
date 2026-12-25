import React from 'react';

interface SlotSyncLogoProps {
  /** Pixel size of the square symbol mark */
  size?: number;
  /** Render purely in currentColor (single-ink print/monochrome test) */
  monochrome?: boolean;
  /** Extra classes on the SVG */
  className?: string;
}

/**
 * SlotSync CS Brand Mark — "The Sync Aperture"
 *
 * Construction:
 *   • 32×32 coordinate grid, exact 180° rotational symmetry around (16, 16).
 *   • Two opposing schedule brackets curve symmetrically to suggest both
 *     synchronized timetables and a subtle negative-space "S".
 *   • A single terracotta capsule sits in the protected center — the open
 *     shared slot carved out between two cohorts.
 *   • Reads clearly at 16px favicon, 28px UI, and large print sizes.
 */
export const SlotSyncLogo: React.FC<SlotSyncLogoProps> = ({
  size = 28,
  monochrome = false,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`flex-shrink-0 overflow-visible ${className}`}
      aria-hidden="true"
    >
      {/* Upper cohort frame */}
      <path
        d="M 25.25 7 H 12.5 C 8.9 7 6 9.9 6 13.5 V 17.25"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-[0.6px] group-hover:-translate-y-[0.5px]"
      />
      {/* Lower cohort frame (exact 180° twin) */}
      <path
        d="M 6.75 25 H 19.5 C 23.1 25 26 22.1 26 18.5 V 14.75"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[0.6px] group-hover:translate-y-[0.5px]"
      />
      {/* Central open synchronized slot */}
      <rect
        x="11.5"
        y="13.75"
        width="9"
        height="4.5"
        rx="2.25"
        fill={monochrome ? 'currentColor' : 'rgb(var(--c-signal))'}
        className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-center group-hover:scale-x-110"
      />
    </svg>
  );
};
