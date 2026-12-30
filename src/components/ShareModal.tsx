import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  buildFacebookShareHref,
  buildWhatsAppShareHref,
  buildXShareHref,
  copyTextToClipboard,
} from '../lib/shareAndSpeech';

export interface ShareTarget {
  headline: string;
  url: string;
}

interface ShareModalProps {
  target: ShareTarget | null;
  onClose: () => void;
}

export function ShareModal({ target, onClose }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [target?.url]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(target.url);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#fcfcfa] dark:bg-[#141412] border border-[#dcd8ce] dark:border-[#2e2c27] shadow-2xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#e4e1d9] dark:border-[#2a2925]">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#dc2626] dark:text-[#fb923c]">
              Share Story
            </p>
            <h2
              id="share-modal-title"
              className="mt-1 font-serif text-lg font-bold leading-snug text-[#141413] dark:text-[#f5f4f0] line-clamp-2"
            >
              {target.headline}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="w-8 h-8 inline-flex items-center justify-center text-[#5a5853] dark:text-[#a8a59e] hover:bg-[#efede7] dark:hover:bg-[#1f1e1b] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <a
            href={buildWhatsAppShareHref(target.headline, target.url)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-[#15803d] hover:bg-[#166534] text-white transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>

          <a
            href={buildXShareHref(target.headline, target.url)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-[#141413] hover:bg-[#2a2925] dark:bg-[#24231f] dark:hover:bg-[#33312c] text-white transition-colors"
          >
            <span>Post on X</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          <a
            href={buildFacebookShareHref(target.url)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold bg-[#1d4ed8] hover:bg-[#1e40af] text-white transition-colors"
          >
            <span>Facebook</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="mt-4 flex items-stretch gap-2">
          <input
            type="text"
            readOnly
            value={target.url}
            aria-label="Story link"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#f4f2ec] dark:bg-[#1b1a17] border border-[#dcd8ce] dark:border-[#32302b] text-[#2c2b28] dark:text-[#dcd9d0] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#dcd8ce] dark:border-[#32302b] bg-white dark:bg-[#1f1e1b] text-[#141413] dark:text-[#f5f4f0] hover:border-[#dc2626] dark:hover:border-[#fb923c] transition-colors shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#15803d] dark:text-[#4ade80]" />
                <span>Link copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
