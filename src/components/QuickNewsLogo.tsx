import { useId } from 'react';

interface QuickNewsLogoProps {
  /**
   * 'full': Vertical stacked QN lightning mark + QuickNews IN wordmark + tagline.
   * 'compact': Smaller horizontal mark + wordmark for reader and legal modal bars.
   * 'icon': Pure QN lightning inline SVG emblem.
   */
  variant?: 'full' | 'compact' | 'icon';
  className?: string;
}

/**
 * Pure transparent inline SVG mark + real HTML/CSS typography for QuickNews IN.
 * Zero <img> tags and zero background fills so it blends seamlessly on both
 * Light and Dark surfaces.
 */
function QnEmblemSvg({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');
  const qMaskId = `qn-q-mask-${uid}`;
  const nMaskId = `qn-n-mask-${uid}`;
  const orangeGradId = `qn-orange-${uid}`;
  const boltGradId = `qn-bolt-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 184 88"
      className={`overflow-visible shrink-0 ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={boltGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFB020" />
          <stop offset="55%" stopColor="#FF6B00" />
          <stop offset="100%" stopColor="#EA4C00" />
        </linearGradient>

        <linearGradient id={orangeGradId} x1="0%" y1="0%" x2="10%" y2="100%">
          <stop offset="0%" stopColor="#FFA726" />
          <stop offset="48%" stopColor="#FF6B00" />
          <stop offset="100%" stopColor="#EE4E14" />
        </linearGradient>

        {/* Transparent cutout gap separating the lightning bolt from the Q ring */}
        <mask id={qMaskId}>
          <rect x="0" y="0" width="184" height="88" fill="#FFFFFF" />
          <path
            d="M54 5 L22 45 L41 45 L27 81 L63 37 L44 37 Z"
            fill="#000000"
            stroke="#000000"
            strokeWidth="7.5"
            strokeLinejoin="miter"
          />
        </mask>

        {/* Transparent parallel diagonal slices inside the N for the green foot and top-right cap */}
        <mask id={nMaskId}>
          <rect x="-10" y="-6" width="84" height="76" fill="#FFFFFF" />
          {/* Remove lower-left region so the #009639 green foot sits cleanly beneath a transparent slash */}
          <polygon points="-2,52 17,29 17,66 -2,66" fill="#000000" />
          {/* Matching parallel transparent diagonal slash near upper-right stem */}
          <polygon points="44,28 65,2 65,9 44,35" fill="#000000" />
        </mask>
      </defs>

      {/* Deep Navy Q (automatically lifts to crisp light chalk in dark mode) */}
      <g
        mask={`url(#${qMaskId})`}
        className="fill-[#0F2942] dark:fill-[#F1F5F9] stroke-[#0F2942] dark:stroke-[#F1F5F9]"
      >
        <circle cx="71" cy="43" r="21.5" fill="none" strokeWidth="14" />
        <polygon points="62,49 77,49 101,76 85,76" stroke="none" />
      </g>

      {/* Vibrant Saffron-Orange Lightning Bolt */}
      <path
        d="M54 5 L22 45 L41 45 L27 81 L63 37 L44 37 Z"
        fill={`url(#${boltGradId})`}
      />

      {/* Dynamic Italicized N with India Green (#009639) Accent */}
      <g transform="translate(105, 13) skewX(-13)">
        <g mask={`url(#${nMaskId})`} fill={`url(#${orangeGradId})`}>
          <rect x="0" y="0" width="14.5" height="62" />
          <rect x="47.5" y="0" width="14.5" height="62" />
          <polygon points="0,0 14.5,0 62,62 47.5,62" />
        </g>

        {/* India Green lower-left diagonal foot below transparent slash */}
        <polygon points="0,56.5 14.5,39 14.5,62 0,62" fill="#009639" />
      </g>
    </svg>
  );
}

export function QuickNewsLogo({ variant = 'full', className = '' }: QuickNewsLogoProps) {
  if (variant === 'icon') {
    return (
      <span
        className={`inline-flex items-center justify-center bg-transparent shrink-0 ${className}`}
        role="img"
        aria-label="QuickNews IN"
      >
        <QnEmblemSvg className="w-10 h-auto" />
      </span>
    );
  }

  if (variant === 'compact') {
    return (
      <span className={`inline-flex items-center gap-2 bg-transparent select-none ${className}`}>
        <QnEmblemSvg className="h-6 sm:h-7 w-auto" />
        <span className="inline-flex items-center gap-1.5 leading-none">
          <span className="font-sans text-[17px] sm:text-[19px] font-extrabold tracking-[-0.03em] leading-none">
            <span className="bg-gradient-to-b from-[#FF9B1A] via-[#FF6B00] to-[#EE4E14] bg-clip-text text-transparent">
              Quick
            </span>
            <span className="text-[#0F2942] dark:text-[#F4F6F9]">News</span>
          </span>
          <span className="inline-flex items-center justify-center rounded-[5px] -skew-x-[10deg] bg-gradient-to-br from-[#D32F2F] to-[#B71C1C] px-1.5 py-[2.5px] font-sans text-[10px] font-extrabold tracking-wide text-white leading-none shadow-xs">
            <span className="skew-x-[2deg] italic">IN</span>
          </span>
        </span>
      </span>
    );
  }

  /* Default 'full': exact vertical stacked layout matching the QuickNews IN brand mark */
  return (
    <span
      className={`inline-flex flex-col items-center justify-center bg-transparent select-none ${className}`}
    >
      {/* Top: Pure Transparent QN Lightning Emblem */}
      <QnEmblemSvg className="h-[34px] sm:h-[42px] w-auto" />

      {/* Middle: QuickNews + slanted red IN badge */}
      <span className="mt-1 inline-flex items-center gap-1.5 sm:gap-2 leading-none">
        <span className="font-sans text-[20px] sm:text-[26px] font-extrabold tracking-[-0.03em] leading-none">
          <span className="bg-gradient-to-b from-[#FF9B1A] via-[#FF6B00] to-[#EE4E14] bg-clip-text text-transparent">
            Quick
          </span>
          <span className="text-[#0F2942] dark:text-[#F4F6F9]">News</span>
        </span>

        <span className="inline-flex items-center justify-center rounded-[6px] -skew-x-[10deg] bg-gradient-to-br from-[#D32F2F] to-[#B71C1C] px-1.5 sm:px-2 py-[3px] sm:py-[4px] font-sans text-[10.5px] sm:text-[13px] font-extrabold tracking-wide text-white leading-none shadow-xs">
          <span className="italic">IN</span>
        </span>
      </span>

      {/* Bottom: Subtle Spaced Uppercase Tagline */}
      <span className="mt-[4px] font-sans text-[7.5px] sm:text-[9px] font-semibold uppercase tracking-[0.22em] text-[#0F2942] dark:text-[#CBD5E1] leading-none whitespace-nowrap">
        FAST. FRESH. INDIA FIRST.
      </span>
    </span>
  );
}
