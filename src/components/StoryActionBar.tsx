import { Check, Link2, MessageCircle, Share2, Square, Volume2 } from 'lucide-react';
import { ReactNode, useState } from 'react';
import {
  buildStoryShareUrl,
  buildWhatsAppShareHref,
  copyTextToClipboard,
} from '../lib/shareAndSpeech';
import { ShareTarget } from './ShareModal';

interface StoryActionBarProps {
  id: string;
  slug: string;
  headline: string;
  summary: string;
  getSpeakText?: () => string;
  isSpeaking?: boolean;
  isSpeechSupported?: boolean;
  onToggleSpeak?: (id: string, text: string) => void;
  onOpenShareModal?: (target: ShareTarget) => void;
  leadingControls?: ReactNode;
  compact?: boolean;
}

export function StoryActionBar({
  id,
  slug,
  headline,
  summary,
  getSpeakText,
  isSpeaking = false,
  isSpeechSupported = true,
  onToggleSpeak,
  onOpenShareModal,
  leadingControls,
  compact = false,
}: StoryActionBarProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = buildStoryShareUrl(slug);
  const whatsappHref = buildWhatsAppShareHref(headline, shareUrl);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${headline} — QuickNews IN`,
          text: summary ? `${headline}\n\n${summary}` : headline,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }
    onOpenShareModal?.({ headline, url: shareUrl });
  };

  const handleListen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onToggleSpeak) return;
    const text = getSpeakText?.().trim() || `${headline}. ${summary}`.trim();
    onToggleSpeak(id, text);
  };

  const baseBtn =
    'inline-flex items-center justify-center gap-1 rounded-[3px] border border-[#e2dfd6] dark:border-[#2e2c27] bg-[#f8f7f3] dark:bg-[#1a1916] text-[#3d3b36] dark:text-[#cfccc4] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]';
  const sizeClass = compact ? 'px-2 py-1 text-[11px] font-medium' : 'px-2.5 py-1.5 text-[11.5px] font-semibold';

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 notranslate"
      onClick={(e) => e.stopPropagation()}
    >
      {leadingControls}
      {isSpeechSupported && onToggleSpeak && (
        <button
          type="button"
          onClick={handleListen}
          aria-pressed={isSpeaking}
          aria-label={isSpeaking ? 'Stop reading story aloud' : 'Listen to story'}
          title={isSpeaking ? 'Stop' : 'Listen'}
          className={`${baseBtn} ${sizeClass} ${
            isSpeaking
              ? '!border-[#dc2626] !bg-[#fef2f2] !text-[#b91c1c] dark:!border-[#f97316] dark:!bg-[#3a1612] dark:!text-[#fdba74]'
              : 'hover:border-[#dc2626] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c]'
          }`}
        >
          {isSpeaking ? (
            <>
              <Square className="w-3 h-3 fill-current shrink-0" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>Listen</span>
            </>
          )}
        </button>
      )}

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        aria-label="Share on WhatsApp"
        title="Share on WhatsApp"
        className={`${baseBtn} ${sizeClass} hover:border-[#16a34a] hover:text-[#15803d] dark:hover:border-[#4ade80] dark:hover:text-[#4ade80]`}
      >
        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>WhatsApp</span>
      </a>

      <button
        type="button"
        onClick={handleShare}
        aria-label="Share story"
        title="Share story"
        className={`${baseBtn} ${sizeClass} hover:border-[#b91c1c] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c]`}
      >
        <Share2 className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Share</span>
      </button>

      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? 'Link copied' : 'Copy story link'}
        title={copied ? 'Link copied' : 'Copy link'}
        className={`${baseBtn} ${sizeClass} ${
          copied
            ? '!border-[#16a34a] !bg-[#f0fdf4] !text-[#15803d] dark:!border-[#22c55e] dark:!bg-[#0f291a] dark:!text-[#4ade80]'
            : 'hover:border-[#141413] hover:text-[#141413] dark:hover:border-[#e5e3dc] dark:hover:text-[#f5f4f0]'
        }`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>Link copied</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span className={compact ? 'sr-only' : ''}>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}
