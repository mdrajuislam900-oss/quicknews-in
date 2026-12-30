import { useEffect, useState } from 'react';
import { GraphicVariant } from '../types/news';

interface ArticleMediaProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  variant?: GraphicVariant;
  label?: string;
  aspectClassName?: string;
  className?: string;
  priority?: boolean;
}

const VARIANT_STYLES: Record<
  GraphicVariant,
  { bg: string; stroke: string; accent: string; title: string }
> = {
  policy: {
    bg: 'bg-[#1c2330] dark:bg-[#1a202c]',
    stroke: '#4b5b75',
    accent: '#d97706',
    title: 'Policy Desk',
  },
  economy: {
    bg: 'bg-[#1a2621] dark:bg-[#17211d]',
    stroke: '#476558',
    accent: '#10b981',
    title: 'Markets & Industry',
  },
  digital: {
    bg: 'bg-[#1e1f2c] dark:bg-[#191a24]',
    stroke: '#55587a',
    accent: '#ef4444',
    title: 'Technology Brief',
  },
  athletics: {
    bg: 'bg-[#261d1b] dark:bg-[#221917]',
    stroke: '#6e524c',
    accent: '#f59e0b',
    title: 'Sports Analysis',
  },
  culture: {
    bg: 'bg-[#252028] dark:bg-[#1e1a21]',
    stroke: '#67586e',
    accent: '#e11d48',
    title: 'Arts & Culture',
  },
};

function EditorialPlate({
  variant = 'policy',
  label,
}: {
  variant?: GraphicVariant;
  label?: string;
}) {
  const palette = VARIANT_STYLES[variant];

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between p-5 text-[#f4f3ef] select-none overflow-hidden ${palette.bg}`}
      aria-hidden="true"
    >
      {/* Subtle architectural line-art SVG motif */}
      <svg
        viewBox="0 0 320 200"
        className="absolute inset-0 w-full h-full opacity-35"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        {variant === 'policy' && (
          <>
            <line x1="20" y1="165" x2="300" y2="165" stroke={palette.stroke} strokeWidth="1" />
            <rect x="65" y="75" width="22" height="90" stroke={palette.stroke} strokeWidth="1" />
            <rect x="115" y="75" width="22" height="90" stroke={palette.stroke} strokeWidth="1" />
            <rect x="183" y="75" width="22" height="90" stroke={palette.stroke} strokeWidth="1" />
            <rect x="233" y="75" width="22" height="90" stroke={palette.stroke} strokeWidth="1" />
            <path d="M52 75 L160 28 L268 75 Z" stroke={palette.accent} strokeWidth="1.2" />
            <circle cx="160" cy="56" r="6" stroke={palette.accent} strokeWidth="1" />
          </>
        )}
        {variant === 'economy' && (
          <>
            <path d="M0 155 H320 M0 115 H320 M0 75 H320 M0 35 H320" stroke={palette.stroke} strokeWidth="0.7" />
            <polyline
              points="28,150 82,126 128,136 184,88 232,96 292,46"
              stroke={palette.accent}
              strokeWidth="1.8"
            />
            <circle cx="184" cy="88" r="4" fill={palette.accent} />
            <circle cx="292" cy="46" r="4" fill={palette.accent} />
          </>
        )}
        {variant === 'digital' && (
          <>
            <circle cx="160" cy="100" r="32" stroke={palette.accent} strokeWidth="1.2" />
            <circle cx="160" cy="100" r="64" stroke={palette.stroke} strokeWidth="1" strokeDasharray="4 4" />
            <circle cx="160" cy="100" r="96" stroke={palette.stroke} strokeWidth="0.8" />
            <line x1="20" y1="100" x2="300" y2="100" stroke={palette.stroke} strokeWidth="0.8" />
            <line x1="160" y1="10" x2="160" y2="190" stroke={palette.stroke} strokeWidth="0.8" />
            <circle cx="224" cy="100" r="4" fill={palette.accent} />
            <circle cx="110" cy="68" r="3" fill="#f4f3ef" />
          </>
        )}
        {(variant === 'athletics' || variant === 'culture') && (
          <>
            <path d="M-20 180 Q160 10 340 180" stroke={palette.stroke} strokeWidth="1.1" />
            <path d="M-20 140 Q160 40 340 140" stroke={palette.accent} strokeWidth="1.1" />
            <circle cx="160" cy="95" r="24" stroke={palette.stroke} strokeWidth="1" />
          </>
        )}
      </svg>

      <div className="relative z-10 flex items-center justify-between text-[11px] font-medium tracking-wider uppercase text-[#d8d5cc]">
        <span>{palette.title}</span>
        <span>QN</span>
      </div>

      <div className="relative z-10">
        <div className="w-8 h-px mb-2.5" style={{ backgroundColor: palette.accent }} />
        <p className="font-serif text-base sm:text-lg leading-snug text-[#f8f7f3]">
          {label || palette.title}
        </p>
      </div>
    </div>
  );
}

export function ArticleMedia({
  src,
  fallbackSrc,
  alt,
  variant = 'policy',
  label,
  aspectClassName = 'aspect-[4/3]',
  className = '',
  priority = false,
}: ArticleMediaProps) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'plate'>(() => {
    if (src) return 'primary';
    if (fallbackSrc) return 'fallback';
    return 'plate';
  });

  useEffect(() => {
    if (src) {
      setStage('primary');
    } else if (fallbackSrc) {
      setStage('fallback');
    } else {
      setStage('plate');
    }
  }, [src, fallbackSrc]);

  const activeSrc = stage === 'primary' ? src : stage === 'fallback' ? fallbackSrc : undefined;

  if (!activeSrc || stage === 'plate') {
    return (
      <div className={`relative w-full overflow-hidden bg-[#f0eee8] dark:bg-[#1c1b18] ${aspectClassName} ${className}`}>
        <EditorialPlate variant={variant} label={label || alt} />
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden bg-[#eceae3] dark:bg-[#1c1b18] ${aspectClassName} ${className}`}>
      <img
        src={activeSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (stage === 'primary' && fallbackSrc && fallbackSrc !== src) {
            setStage('fallback');
          } else {
            setStage('plate');
          }
        }}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
