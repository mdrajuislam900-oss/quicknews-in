import { useEffect, useRef } from 'react';

type AdSlotVariant = 'leaderboard' | 'sidebar-rectangle' | 'in-article';

interface AdSlotProps {
  variant: AdSlotVariant;
  slotId: string;
  className?: string;
}

const SLOT_CONFIG: Record<
  AdSlotVariant,
  { containerClass: string; ariaLabel: string; format: string; layout?: string }
> = {
  leaderboard: {
    containerClass: 'min-h-[82px] sm:min-h-[90px] w-full max-w-[728px] mx-auto',
    ariaLabel: 'Leaderboard advertisement',
    format: 'auto',
  },
  'sidebar-rectangle': {
    containerClass: 'min-h-[250px] w-full',
    ariaLabel: 'Sidebar advertisement',
    format: 'rectangle',
  },
  'in-article': {
    containerClass: 'min-h-[100px] w-full',
    ariaLabel: 'In-article advertisement',
    format: 'fluid',
    layout: 'in-article',
  },
};

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

const RAW_ADSENSE_CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT_ID ?? '').trim();

/** Only activate AdSense when given a real numeric ca-pub publisher ID. */
function isRealAdsenseClientId(clientId: string): boolean {
  return /^ca-pub-\d{10,20}$/.test(clientId);
}

export const HAS_REAL_ADSENSE = isRealAdsenseClientId(RAW_ADSENSE_CLIENT);

function ensureAdsenseScript(clientId: string): void {
  if (typeof document === 'undefined') return;
  if (document.querySelector('script[data-quicknews-adsense="true"]')) return;

  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  script.dataset.quicknewsAdsense = 'true';
  document.head.appendChild(script);
}

export function AdSlot({ variant, slotId, className = '' }: AdSlotProps) {
  const config = SLOT_CONFIG[variant];
  const insRef = useRef<HTMLModElement>(null);

  useEffect(() => {
    if (!HAS_REAL_ADSENSE) return;
    ensureAdsenseScript(RAW_ADSENSE_CLIENT);

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore ad-blocker or duplicate-slot push errors gracefully.
    }
  }, [slotId]);

  // Avoid rendering awkward blank outline boxes when no live AdSense account is active.
  if (!HAS_REAL_ADSENSE) {
    if (variant === 'sidebar-rectangle') {
      return (
        <aside
          aria-label="About QuickNews IN"
          className={`w-full ${className}`}
        >
          <div className="border border-[#e4e1d9] dark:border-[#292824] border-t-2 border-t-[#dc2626] dark:border-t-[#ea580c] bg-white dark:bg-[#141412] px-4 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b91c1c] dark:text-[#fb923c]">
              QuickNews IN
            </p>
            <p className="mt-1.5 font-serif text-[15px] font-bold leading-snug text-[#141413] dark:text-[#f5f4f0]">
              Daily India &amp; West Bengal News + Govt Job Alerts
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5a5853] dark:text-[#a8a59e]">
              Fast, verified briefings across breaking headlines, Kolkata &amp; district updates, and recruitment notices.
            </p>
          </div>
        </aside>
      );
    }

    return null;
  }

  return (
    <aside
      aria-label={config.ariaLabel}
      data-ad-slot={slotId}
      className={`w-full ${className}`}
    >
      <div
        className={`flex flex-col items-center justify-center border border-[#e5e2da] dark:border-[#2a2925] bg-[#f7f6f2] dark:bg-[#151412] px-3 py-2.5 overflow-hidden ${config.containerClass}`}
      >
        <span className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#88847c] dark:text-[#7f7c75] select-none">
          Advertisement
        </span>

        <ins
          ref={insRef}
          className="adsbygoogle block w-full mt-1.5"
          style={{ display: 'block', textAlign: config.layout ? 'center' : undefined }}
          data-ad-client={RAW_ADSENSE_CLIENT}
          data-ad-slot={slotId}
          data-ad-format={config.format}
          data-ad-layout={config.layout}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
