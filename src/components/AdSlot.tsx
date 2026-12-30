import { useEffect, useRef, useState } from 'react';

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
    containerClass: 'w-full max-w-[728px] mx-auto',
    ariaLabel: 'Leaderboard advertisement',
    format: 'auto',
  },
  'sidebar-rectangle': {
    containerClass: 'w-full',
    ariaLabel: 'Sidebar advertisement',
    format: 'rectangle',
  },
  'in-article': {
    containerClass: 'w-full',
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

type AdStatus = 'pending' | 'filled' | 'unfilled';

export function AdSlot({ variant, slotId, className = '' }: AdSlotProps) {
  const config = SLOT_CONFIG[variant];
  const insRef = useRef<HTMLModElement>(null);
  const [adStatus, setAdStatus] = useState<AdStatus>('pending');

  useEffect(() => {
    if (!HAS_REAL_ADSENSE) return;
    setAdStatus('pending');
    ensureAdsenseScript(RAW_ADSENSE_CLIENT);

    const insEl = insRef.current;
    if (!insEl) return;

    const evaluateStatus = () => {
      const statusAttr = insEl.getAttribute('data-ad-status');
      if (statusAttr === 'unfilled') {
        setAdStatus('unfilled');
        return;
      }
      if (statusAttr === 'filled') {
        setAdStatus('filled');
        return;
      }
      const iframe = insEl.querySelector('iframe');
      if (iframe && iframe.getBoundingClientRect().height > 20) {
        setAdStatus('filled');
      }
    };

    const observer = new MutationObserver(evaluateStatus);
    observer.observe(insEl, {
      attributes: true,
      attributeFilter: ['data-ad-status', 'style'],
      childList: true,
      subtree: true,
    });

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      setAdStatus('unfilled');
    }

    // If blocked or never filled within 4s, keep the slot collapsed with no blank gap.
    const fallbackTimer = window.setTimeout(() => {
      setAdStatus((prev) => (prev === 'filled' ? 'filled' : 'unfilled'));
    }, 4000);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [slotId]);

  // No real AdSense account active, or ad unit unfilled/blocked: never render a blank grey box.
  if (!HAS_REAL_ADSENSE || adStatus === 'unfilled') {
    if (variant === 'sidebar-rectangle') {
      return (
        <aside aria-label="QuickNews IN updates" className="w-full">
          <div className="border border-[#e4e1d9] dark:border-[#292824] border-t-2 border-t-[#dc2626] dark:border-t-[#ea580c] bg-white dark:bg-[#141412] px-4 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#b91c1c] dark:text-[#fb923c]">
              QuickNews IN
            </p>
            <p className="mt-1 font-serif text-[14.5px] font-bold leading-snug text-[#141413] dark:text-[#f5f4f0]">
              Fast India, West Bengal &amp; Govt Job Updates
            </p>
          </div>
        </aside>
      );
    }

    return null;
  }

  const isFilled = adStatus === 'filled';

  return (
    <aside
      aria-label={config.ariaLabel}
      aria-hidden={!isFilled}
      data-ad-slot={slotId}
      className={
        isFilled
          ? variant === 'leaderboard'
            ? `w-full border-b border-[#e8e5dd] dark:border-[#22211e] bg-[#f4f2ec] dark:bg-[#121210] py-2.5 px-4 sm:px-6 lg:px-8 ${className}`
            : `w-full ${className}`
          : 'w-full h-0 overflow-hidden m-0 p-0 border-0 pointer-events-none'
      }
    >
      <div
        className={
          isFilled
            ? `flex flex-col items-center justify-center border border-[#e5e2da] dark:border-[#2a2925] bg-[#f7f6f2] dark:bg-[#151412] px-3 py-2 overflow-hidden ${config.containerClass}`
            : config.containerClass
        }
      >
        {isFilled && (
          <span className="text-[10px] font-medium tracking-[0.18em] uppercase text-[#88847c] dark:text-[#7f7c75] select-none mb-1.5">
            Advertisement
          </span>
        )}

        <ins
          ref={insRef}
          className="adsbygoogle block w-full"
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
