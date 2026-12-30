import { ArrowLeft, ExternalLink, Eye, Heart, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getCategoryFallbackImage } from '../lib/categoryFallbackImages';
import {
  ArticleStats,
  formatCompactCount,
  formatViewsLabel,
  isArticleLiked,
  recordArticleView,
  subscribeArticleStats,
  toggleArticleLike,
} from '../lib/engagementRtdb';
import { formatPubDate, getSourceHost, sanitizeHttpUrl } from '../lib/firebaseRtdb';
import { Article } from '../types/news';
import { AdSlot } from './AdSlot';
import { ArticleMedia } from './ArticleMedia';
import { CommentsSection } from './CommentsSection';
import { QuickNewsLogo } from './QuickNewsLogo';
import { ShareTarget } from './ShareModal';
import { StoryActionBar } from './StoryActionBar';

interface ArticleReaderProps {
  article: Article;
  relatedArticles: Article[];
  initialStats?: ArticleStats;
  onClose: () => void;
  onSelectArticle: (article: Article) => void;
  speakingId?: string | null;
  isSpeechSupported?: boolean;
  onToggleSpeak?: (id: string, text: string) => void;
  onOpenShareModal?: (target: ShareTarget) => void;
}

export function ArticleReader({
  article,
  relatedArticles,
  initialStats,
  onClose,
  onSelectArticle,
  speakingId,
  isSpeechSupported = false,
  onToggleSpeak,
  onOpenShareModal,
}: ArticleReaderProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [stats, setStats] = useState<ArticleStats>({
    views: initialStats?.views ?? 0,
    likes: initialStats?.likes ?? 0,
  });
  const [liked, setLiked] = useState<boolean>(() => isArticleLiked(article.id));
  const [isTogglingLike, setIsTogglingLike] = useState(false);
  const [likeError, setLikeError] = useState<string | null>(null);

  const safeExternalUrl = sanitizeHttpUrl(article.externalLink);
  const sourceHost = getSourceHost(safeExternalUrl);
  const isExternalFeedItem = Boolean(safeExternalUrl);
  const categoryLabel =
    article.displayCategory ??
    (article.category === 'WB' ? 'West Bengal' : article.category);
  const publishedLabel = formatPubDate(article.publishedAt);
  const fallbackImage = getCategoryFallbackImage(
    article.isJob ? 'Jobs' : article.category,
    article.region,
    `${categoryLabel} ${article.headline} ${article.summary}`
  );

  const getSpeakText = () => {
    const h = headlineRef.current?.innerText?.trim() || article.headline;
    const s = summaryRef.current?.innerText?.trim() || article.summary;
    return [h, s].filter(Boolean).join('. ');
  };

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

  // Reset scroll, sync live stats, and record a deduplicated view when opening an article.
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setReadProgress(0);
    setLiked(isArticleLiked(article.id));
    setLikeError(null);
    setStats({
      views: initialStats?.views ?? 0,
      likes: initialStats?.likes ?? 0,
    });

    const unsubscribe = subscribeArticleStats(article.id, (nextStats) => {
      setStats(nextStats);
    });
    recordArticleView(article.id);

    return () => {
      unsubscribe();
    };
  }, [article.id]);

  const handleToggleLike = async () => {
    if (isTogglingLike) return;
    setIsTogglingLike(true);
    setLikeError(null);

    const prevLiked = liked;
    const prevLikes = stats.likes;
    const optimisticLiked = !prevLiked;
    setLiked(optimisticLiked);
    setStats((prev) => ({
      ...prev,
      likes: Math.max(0, prev.likes + (optimisticLiked ? 1 : -1)),
    }));

    try {
      const result = await toggleArticleLike(article.id);
      setLiked(result.liked);
      if (result.likes !== null) {
        setStats((prev) => ({ ...prev, likes: result.likes ?? prev.likes }));
      }
    } catch (err) {
      setLiked(prevLiked);
      setStats((prev) => ({ ...prev, likes: prevLikes }));
      setLikeError(
        err instanceof Error ? err.message : 'Unable to update like count right now.'
      );
    } finally {
      setIsTogglingLike(false);
    }
  };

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

  // Format exact IST date only when publishedAt is a parseable timestamp.
  const exactPublishedDate = useMemo(() => {
    if (!article.publishedAt) return '';
    const ts = Date.parse(article.publishedAt);
    if (Number.isNaN(ts)) return '';
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(ts));
  }, [article.publishedAt]);

  // Avoid duplicating summary text when body merely contains the single rewritten summary.
  const bodyParagraphs = useMemo(() => {
    const normalizedSummary = article.summary.trim();
    return article.body
      .map((p) => p.trim())
      .filter((p) => p.length > 0 && p !== normalizedSummary);
  }, [article.body, article.summary]);

  const showMidArticleAd = bodyParagraphs.length >= 3;
  const midPoint = Math.max(2, Math.floor(bodyParagraphs.length / 2));
  const firstHalf = showMidArticleAd ? bodyParagraphs.slice(0, midPoint) : bodyParagraphs;
  const secondHalf = showMidArticleAd ? bodyParagraphs.slice(midPoint) : [];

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
            className="inline-flex items-center gap-2 text-sm font-medium text-[#2c2b28] dark:text-[#e5e3dc] hover:text-[#b91c1c] dark:hover:text-[#fb923c] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{article.isJob ? 'Back to Jobs' : 'Back to Front Page'}</span>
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
          className="absolute bottom-0 left-0 h-[2px] bg-[#b91c1c] dark:bg-[#fb923c] transition-transform duration-150 origin-left"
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
          {/* Category, Desk Badge & Publish Info */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium mb-3.5">
            {article.isTopStory && !article.isJob && (
              <span className="inline-flex items-center rounded-sm bg-gradient-to-r from-[#dc2626] to-[#ea580c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white whitespace-nowrap">
                Top News
              </span>
            )}
            <span className="inline-flex items-center rounded-sm border border-[#e0dcd2] dark:border-[#34322d] bg-[#f5f4ef] dark:bg-[#191815] px-2 py-0.5 text-[11px] font-bold text-[#b91c1c] dark:text-[#fb923c]">
              {categoryLabel}
            </span>
            {article.region && article.region !== categoryLabel && (
              <span className="text-[#4f4d47] dark:text-[#c7c4bc] font-medium">
                {article.region}
              </span>
            )}
            {article.location && article.location !== categoryLabel && article.location !== article.region && (
              <>
                <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                  ·
                </span>
                <span className="text-[#5a5853] dark:text-[#a8a59e]">{article.location}</span>
              </>
            )}
            {article.readingTimeMinutes > 0 && (
              <>
                <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                  ·
                </span>
                <span className="text-[#5a5853] dark:text-[#a8a59e] tabular-nums">
                  {article.readingTimeMinutes} min read
                </span>
              </>
            )}
          </div>

          <h1
            id="reader-headline"
            ref={headlineRef}
            className="font-serif text-[clamp(1.85rem,3.8vw,2.85rem)] font-bold leading-[1.16] tracking-tight text-[#141413] dark:text-[#f5f4f0] [text-wrap:balance]"
          >
            {article.headline}
          </h1>

          {/* Byline / Publish Time, Live Views, Like & Share Row */}
          <div className="mt-6 py-4 border-y border-[#e4e1d9] dark:border-[#2a2925] flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm">
                <p className="font-semibold text-[#141413] dark:text-[#f2f1ed]">
                  {isExternalFeedItem
                    ? sourceHost
                      ? `Source: ${sourceHost}`
                      : 'QuickNews IN Summary'
                    : `By ${article.author}`}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5a5853] dark:text-[#a8a59e] mt-0.5 tabular-nums">
                  {(exactPublishedDate || publishedLabel) && (
                    <span>
                      Published {exactPublishedDate ? `${exactPublishedDate} IST` : publishedLabel}
                      {exactPublishedDate && publishedLabel && publishedLabel !== exactPublishedDate
                        ? ` · ${publishedLabel}`
                        : ''}
                    </span>
                  )}
                  {(exactPublishedDate || publishedLabel) && (
                    <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                      ·
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-medium text-[#3f3d38] dark:text-[#cfccc4]">
                    <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{formatViewsLabel(stats.views)}</span>
                  </span>
                </div>
              </div>

              {/* Live Like / Unlike Toggle */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleLike}
                  disabled={isTogglingLike}
                  aria-pressed={liked}
                  aria-label={liked ? 'Unlike article' : 'Like article'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[3px] text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    liked
                      ? 'border-[#dc2626] bg-[#fef2f2] text-[#b91c1c] dark:border-[#f87171] dark:bg-[#3f1616] dark:text-[#fca5a5]'
                      : 'border-[#d6d3ca] dark:border-[#34322d] bg-[#f8f7f3] dark:bg-[#1a1916] text-[#2c2b28] dark:text-[#e5e3dc] hover:border-[#dc2626] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c]'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 shrink-0 ${liked ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{liked ? 'Liked' : 'Like'}</span>
                  <span className="tabular-nums opacity-90">{formatCompactCount(stats.likes)}</span>
                </button>
              </div>
            </div>

            {likeError && (
              <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#fca5a5]">
                {likeError}
              </p>
            )}

            <StoryActionBar
              id={article.id}
              slug={article.slug}
              headline={article.headline}
              summary={article.summary}
              getSpeakText={getSpeakText}
              isSpeaking={speakingId === article.id}
              isSpeechSupported={isSpeechSupported}
              onToggleSpeak={onToggleSpeak}
              onOpenShareModal={onOpenShareModal}
            />
          </div>

          {/* Hero Photograph & Caption */}
          <figure className="my-8">
            <ArticleMedia
              src={article.imageUrl}
              fallbackSrc={fallbackImage}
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

          {/* Full Rewritten Summary */}
          {article.summary && (
            <div className="my-6 text-[18px] leading-[1.78] text-[#22211e] dark:text-[#eae8e1]">
              <p
                ref={summaryRef}
                className={bodyParagraphs.length === 0 ? 'editorial-dropcap' : ''}
              >
                {article.summary}
              </p>
            </div>
          )}

          {/* 3–4 Bullet-Point Key Highlights */}
          {article.highlights.length > 0 && (
            <section
              aria-label="Key highlights"
              className="my-8 p-5 sm:p-6 bg-[#f5f4ef] dark:bg-[#171614] border border-[#e4e1d9] dark:border-[#2a2925]"
            >
              <h2 className="text-xs font-semibold tracking-wider uppercase text-[#b91c1c] dark:text-[#fb923c] mb-3.5">
                {article.isJob ? 'Recruitment Details' : 'Key Highlights'}
              </h2>
              <ul className="space-y-2.5 text-[15px] leading-relaxed text-[#22211e] dark:text-[#e6e4dd] list-disc pl-5 marker:text-[#b91c1c] dark:marker:text-[#fb923c]">
                {article.highlights.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Additional Article Body Paragraphs */}
          {firstHalf.length > 0 && (
            <div className="space-y-5 text-[17px] leading-[1.82] text-[#242320] dark:text-[#e2e0d8]">
              {firstHalf.map((paragraph, index) => (
                <p key={index} className={index === 0 && !article.summary ? 'editorial-dropcap' : ''}>
                  {paragraph}
                </p>
              ))}
            </div>
          )}

          {/* In-Article AdSense-Ready Slot for full multi-paragraph articles */}
          {showMidArticleAd && (
            <AdSlot
              variant="in-article"
              slotId="in-article-mid-body"
              className="my-10"
            />
          )}

          {/* Remainder of Article Body */}
          {secondHalf.length > 0 && (
            <div className="space-y-5 text-[17px] leading-[1.82] text-[#242320] dark:text-[#e2e0d8]">
              {secondHalf.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          )}

          {/* Small Secondary Action to Read Full Original Source */}
          {safeExternalUrl && (
            <div className="mt-9 pt-6 border-t border-[#e4e1d9] dark:border-[#2a2925] flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#696660] dark:text-[#98958d]">
                {article.isJob
                  ? 'Verify official eligibility, dates, and fees on the original announcement.'
                  : sourceHost
                    ? `Summary prepared from original reporting at ${sourceHost}.`
                    : 'Summary prepared from the original published report.'}
              </p>

              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm border border-[#d0ccc2] dark:border-[#3b3933] bg-[#f5f4ef] dark:bg-[#1a1916] text-[#1f1e1c] dark:text-[#e5e3dc] hover:border-[#dc2626] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                <span>Read Full Original Source &rarr;</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Live Reader Comments Section */}
          <CommentsSection articleId={article.id} />

          {/* Related Stories */}
          {relatedArticles.length > 0 && (
            <section className="mt-14 pt-8 border-t border-[#e4e1d9] dark:border-[#2a2925]">
              <h2 className="font-serif text-xl font-bold text-[#141413] dark:text-[#f5f4f0] mb-5">
                More From QuickNews IN
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {relatedArticles.slice(0, 2).map((related) => {
                  const relatedDate = formatPubDate(related.publishedAt);
                  return (
                    <button
                      key={related.id}
                      type="button"
                      onClick={() => onSelectArticle(related)}
                      className="group text-left cursor-pointer border-b border-[#e4e1d9] dark:border-[#2a2925] pb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91c1c]"
                    >
                      <span className="text-xs font-semibold text-[#b91c1c] dark:text-[#fb923c]">
                        {related.displayCategory ?? related.category}
                      </span>
                      <h3 className="mt-1 font-serif text-lg font-bold leading-snug text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#fb923c] transition-colors">
                        {related.headline}
                      </h3>
                      {(relatedDate || related.readingTimeMinutes > 0) && (
                        <p className="mt-1.5 text-xs text-[#5a5853] dark:text-[#a8a59e]">
                          {relatedDate}
                          {relatedDate && related.readingTimeMinutes > 0 ? ' · ' : ''}
                          {related.readingTimeMinutes > 0 ? `${related.readingTimeMinutes} min read` : ''}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </article>
      </div>
    </div>
  );
}
