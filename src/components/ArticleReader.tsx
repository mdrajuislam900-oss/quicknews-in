import { ArrowLeft, Check, Copy, Share2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatRelativeTime } from '../lib/firebaseRtdb';
import { Article } from '../types/news';
import { AdSlot } from './AdSlot';
import { ArticleMedia } from './ArticleMedia';
import { QuickNewsLogo } from './QuickNewsLogo';

interface ArticleReaderProps {
  article: Article;
  relatedArticles: Article[];
  onClose: () => void;
  onSelectArticle: (article: Article) => void;
}

export function ArticleReader({
  article,
  relatedArticles,
  onClose,
  onSelectArticle,
}: ArticleReaderProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [copied, setCopied] = useState(false);

  // Build shareable URL safely without hardcoding hostnames.
  const shareUrl = useMemo(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '';
    return `${base}?story=${encodeURIComponent(article.slug)}`;
  }, [article.slug]);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${article.headline} — QuickNews IN\n${shareUrl}`
  )}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrl
  )}`;

  // Lock background scroll & close on Escape.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Reset scroll position when switching to a related article.
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setReadProgress(0);
    setCopied(false);
  }, [article.id]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setReadProgress(100);
      return;
    }
    setReadProgress(Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100)));
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for restricted clipboard environments.
      const temp = document.createElement('input');
      temp.value = shareUrl;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const publishedDateFormatted = new Date(article.publishedAt).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

  // Split body so the in-article ad unit rests cleanly mid-story.
  const midPoint = Math.max(2, Math.floor(article.body.length / 2));
  const firstHalf = article.body.slice(0, midPoint);
  const secondHalf = article.body.slice(midPoint);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#fcfcfa] dark:bg-[#0f0f0e] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-headline"
    >
      {/* Distraction-Free Reader Top Bar */}
      <div className="relative border-b border-[#e4e1d9] dark:border-[#2a2925] bg-[#fcfcfa]/95 dark:bg-[#0f0f0e]/95 backdrop-blur-sm shrink-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#2c2b28] dark:text-[#e5e3dc] hover:text-[#b91c1c] dark:hover:text-[#f87171] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Front Page</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex cursor-pointer hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded-sm"
            aria-label="QuickNews IN Home"
          >
            <QuickNewsLogo variant="compact" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close article"
            className="w-9 h-9 inline-flex items-center justify-center text-[#474540] dark:text-[#b5b2aa] hover:bg-[#f0eee8] dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Reading Progress Bar */}
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[2px] bg-[#b91c1c] dark:bg-[#f87171] transition-transform duration-150 origin-left"
          style={{ width: '100%', transform: `scaleX(${readProgress / 100})` }}
        />
      </div>

      {/* Scrollable Reading Canvas */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto"
      >
        <article className="max-w-[760px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
          {/* Category, Desk Badge & Dateline */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium mb-3.5">
            {article.isTopStory && (
              <span className="inline-flex items-center rounded-sm bg-gradient-to-r from-[#dc2626] to-[#ea580c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white whitespace-nowrap">
                Top News
              </span>
            )}
            <span className="inline-flex items-center rounded-sm border border-[#e0dcd2] dark:border-[#34322d] bg-[#f5f4ef] dark:bg-[#191815] px-2 py-0.5 text-[11px] font-bold text-[#b91c1c] dark:text-[#fb923c]">
              {article.category === 'WB' ? 'West Bengal' : article.category}
            </span>
            {article.region && (
              <span className="text-[#4f4d47] dark:text-[#c7c4bc] font-medium">
                {article.region}
              </span>
            )}
            <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
              ·
            </span>
            <span className="text-[#5a5853] dark:text-[#a8a59e]">{article.location}</span>
            <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
              ·
            </span>
            <span className="text-[#5a5853] dark:text-[#a8a59e] tabular-nums">
              {article.readingTimeMinutes} min read
            </span>
          </div>

          <h1
            id="reader-headline"
            className="font-serif text-[clamp(2rem,4vw,3rem)] font-bold leading-[1.14] tracking-tight text-[#141413] dark:text-[#f5f4f0] [text-wrap:balance]"
          >
            {article.headline}
          </h1>

          <p className="mt-4 text-lg leading-relaxed text-[#474540] dark:text-[#c7c4bc]">
            {article.summary}
          </p>

          {/* Byline & Share Row */}
          <div className="mt-6 py-4 border-y border-[#e4e1d9] dark:border-[#2a2925] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm">
              <p className="font-semibold text-[#141413] dark:text-[#f2f1ed]">
                By {article.author}
              </p>
              <p className="text-xs text-[#5a5853] dark:text-[#a8a59e] mt-0.5 tabular-nums">
                Published {publishedDateFormatted} IST · {formatRelativeTime(article.publishedAt)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d6d3ca] dark:border-[#34322d] text-[#1f1e1c] dark:text-[#e5e3dc] hover:bg-[#f2f0ea] dark:hover:bg-[#1e1d1a] transition-colors whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                WhatsApp
              </a>

              <a
                href={facebookHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d6d3ca] dark:border-[#34322d] text-[#1f1e1c] dark:text-[#e5e3dc] hover:bg-[#f2f0ea] dark:hover:bg-[#1e1d1a] transition-colors whitespace-nowrap"
              >
                Facebook
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#d6d3ca] dark:border-[#34322d] text-[#1f1e1c] dark:text-[#e5e3dc] hover:bg-[#f2f0ea] dark:hover:bg-[#1e1d1a] transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803d] dark:text-[#4ade80]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Link
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Hero Photograph & Caption */}
          <figure className="my-8">
            <ArticleMedia
              src={article.imageUrl}
              alt={article.headline}
              variant={article.graphicVariant}
              label={article.graphicLabel}
              aspectClassName="aspect-[16/9]"
              priority
            />
            {article.imageCaption && (
              <figcaption className="mt-2.5 text-xs font-serif italic text-[#5a5853] dark:text-[#a8a59e]">
                {article.imageCaption}
              </figcaption>
            )}
          </figure>

          {/* 3–4 Bullet-Point Key Highlights */}
          {article.highlights.length > 0 && (
            <section
              aria-label="Key highlights"
              className="my-8 p-5 sm:p-6 bg-[#f5f4ef] dark:bg-[#171614] border border-[#e4e1d9] dark:border-[#2a2925]"
            >
              <h2 className="text-xs font-semibold tracking-wider uppercase text-[#b91c1c] dark:text-[#f87171] mb-3.5">
                Key Highlights
              </h2>
              <ul className="space-y-2.5 text-[15px] leading-relaxed text-[#22211e] dark:text-[#e6e4dd] list-disc pl-5 marker:text-[#b91c1c] dark:marker:text-[#f87171]">
                {article.highlights.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </section>
          )}

          {/* First Half of Article Body */}
          <div className="space-y-5 text-[17px] leading-[1.82] text-[#242320] dark:text-[#e2e0d8]">
            {firstHalf.map((paragraph, index) => (
              <p key={index} className={index === 0 ? 'editorial-dropcap' : ''}>
                {paragraph}
              </p>
            ))}
          </div>

          {/* In-Article AdSense-Ready Slot */}
          <AdSlot
            variant="in-article"
            slotId="in-article-mid-body"
            className="my-10"
          />

          {/* Remainder of Article Body */}
          {secondHalf.length > 0 && (
            <div className="space-y-5 text-[17px] leading-[1.82] text-[#242320] dark:text-[#e2e0d8]">
              {secondHalf.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          )}

          {/* Related Stories */}
          {relatedArticles.length > 0 && (
            <section className="mt-14 pt-8 border-t border-[#e4e1d9] dark:border-[#2a2925]">
              <h2 className="font-serif text-xl font-bold text-[#141413] dark:text-[#f5f4f0] mb-5">
                More From QuickNews IN
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {relatedArticles.slice(0, 2).map((related) => (
                  <button
                    key={related.id}
                    type="button"
                    onClick={() => onSelectArticle(related)}
                    className="group text-left cursor-pointer border-b border-[#e4e1d9] dark:border-[#2a2925] pb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91c1c]"
                  >
                    <span className="text-xs font-semibold text-[#b91c1c] dark:text-[#f87171]">
                      {related.category}
                    </span>
                    <h3 className="mt-1 font-serif text-lg font-bold leading-snug text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#f87171] transition-colors">
                      {related.headline}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#5a5853] dark:text-[#a8a59e]">
                      {formatRelativeTime(related.publishedAt)} · {related.readingTimeMinutes} min read
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
