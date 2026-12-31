import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Calendar,
  ExternalLink,
  Eye,
  FileDown,
  Globe,
  GraduationCap,
  Heart,
  MapPin,
  MessageSquare,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCategoryFallbackImage } from '../lib/categoryFallbackImages';
import {
  ArticleStats,
  formatCompactCount,
  formatViewsLabel,
  isArticleLiked,
  subscribeArticleStats,
  toggleArticleLike,
} from '../lib/engagementRtdb';
import {
  formatPubDate,
  formatShortDate,
  getSourceHost,
  sanitizeHttpUrl,
} from '../lib/firebaseRtdb';
import { AppLanguage, LANGUAGE_OPTIONS } from '../lib/shareAndSpeech';
import { Article } from '../types/news';
import { AdSlot } from './AdSlot';
import { ArticleMedia } from './ArticleMedia';
import { CommentsSection } from './CommentsSection';
import { JobOrgVisual } from './JobOrgVisual';
import { QuickNewsLogo } from './QuickNewsLogo';
import { ShareTarget } from './ShareModal';
import { StoryActionBar } from './StoryActionBar';

interface ArticleReaderProps {
  article: Article;
  relatedArticles: Article[];
  initialStats?: ArticleStats;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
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
  language,
  onChangeLanguage,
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
    commentsCount: initialStats?.commentsCount ?? 0,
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

  const jobDetails = article.jobDetails;
  const safePdfUrl = sanitizeHttpUrl(jobDetails?.pdfUrl ?? undefined);
  const safeOfficialApplyUrl = sanitizeHttpUrl(jobDetails?.officialApplyUrl ?? undefined);
  const postWiseVacancies = jobDetails?.vacancies?.postWise ?? [];
  const totalVacanciesCount = jobDetails?.vacancies?.totalCount ?? null;

  const getSpeakText = () => {
    const h = headlineRef.current?.innerText?.trim() || article.headline;
    const s = summaryRef.current?.innerText?.trim() || article.summary;
    return [h, s].filter(Boolean).join('. ');
  };

  // Lock background scroll & close on Escape while preserving underlying feed scroll position.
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

  // Reset modal scroll and subscribe to live stats under `articles/{articleId}`.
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
      commentsCount: initialStats?.commentsCount ?? 0,
    });

    const unsubscribe = subscribeArticleStats(article.id, (nextStats) => {
      setStats(nextStats);
    });

    return () => {
      unsubscribe();
    };
  }, [article.id]);

  const handleCommentsCountChange = useCallback((count: number) => {
    setStats((prev) => (prev.commentsCount === count ? prev : { ...prev, commentsCount: count }));
  }, []);

  const handleScrollToComments = () => {
    const container = scrollContainerRef.current;
    const commentsEl = container?.querySelector('#reader-comments') as HTMLElement | null;
    if (commentsEl) {
      commentsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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

  const renderDateValue = (raw?: string | null) => {
    if (!raw) return 'Not specified';
    const trimmed = raw.trim();
    if (!trimmed) return 'Not specified';
    return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? formatShortDate(trimmed) : trimmed;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#fcfcfa] dark:bg-[#0e0e0d] flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-headline"
    >
      {/* Distraction-Free Reader Top Bar */}
      <div
        translate="no"
        className="relative border-b border-[#e4e1d9] dark:border-[#2a2925] bg-[#fcfcfa]/95 dark:bg-[#0f0f0e]/95 backdrop-blur-sm shrink-0 notranslate"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#2c2b28] dark:text-[#e5e3dc] hover:text-[#b91c1c] dark:hover:text-[#fb923c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{article.isJob ? 'Back to Jobs' : 'Back to Feed'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="hidden md:inline-flex cursor-pointer hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded-sm"
            aria-label="QuickNews IN Home"
          >
            <QuickNewsLogo variant="compact" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close article reader"
            className="w-9 h-9 inline-flex items-center justify-center rounded-md text-[#474540] dark:text-[#b5b2aa] hover:bg-[#f0eee8] dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer shrink-0"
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
        <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-7 sm:py-11">
          {/* Category Badge + Reader-Scoped Language Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div translate="no" className="flex flex-wrap items-center gap-2 text-xs font-medium notranslate">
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
            </div>

            {/* Article-only Language Switcher (English / हिन्दी / বাংলা) */}
            <div
              translate="no"
              role="group"
              aria-label="Translate this article"
              className="inline-flex items-center border border-[#dcd8ce] dark:border-[#32302b] bg-[#f4f2ec] dark:bg-[#191815] rounded-md p-0.5 text-[11.5px] notranslate"
            >
              <Globe
                aria-hidden="true"
                className="w-3.5 h-3.5 text-[#696660] dark:text-[#98958d] mx-1.5 shrink-0"
              />
              {LANGUAGE_OPTIONS.map((opt) => {
                const isSelected = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLanguage(opt.code)}
                    aria-pressed={isSelected}
                    className={`px-2.5 py-1 rounded-[4px] leading-none transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                      isSelected
                        ? 'bg-[#141413] text-white font-semibold dark:bg-[#f5f4f0] dark:text-[#141413]'
                        : 'text-[#4a4843] dark:text-[#b5b2aa] font-medium hover:text-[#141413] dark:hover:text-[#f5f4f0]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <h1
            id="reader-headline"
            ref={headlineRef}
            translate="yes"
            className="font-serif text-[clamp(1.75rem,3.6vw,2.75rem)] font-bold leading-[1.16] tracking-tight text-[#141413] dark:text-[#f5f4f0] [text-wrap:balance]"
          >
            {article.headline}
          </h1>

          {/* Byline, Source Domain, Timestamp & Live Views / Likes / Comments Row */}
          <div
            translate="no"
            className="mt-5 py-4 border-y border-[#e4e1d9] dark:border-[#2a2925] flex flex-col gap-3.5 notranslate"
          >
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
                      {exactPublishedDate ? `${exactPublishedDate} IST` : publishedLabel}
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
                  <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#3f3d38] dark:text-[#cfccc4]">
                    <Heart className={`w-3.5 h-3.5 shrink-0 ${liked ? 'text-[#dc2626] fill-[#dc2626]' : ''}`} aria-hidden="true" />
                    <span>{formatCompactCount(stats.likes)}</span>
                  </span>
                  <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={handleScrollToComments}
                    className="inline-flex items-center gap-1 font-medium text-[#3f3d38] dark:text-[#cfccc4] hover:text-[#dc2626] dark:hover:text-[#fb923c] transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{formatCompactCount(stats.commentsCount)}</span>
                  </button>
                </div>
              </div>
            </div>

            {likeError && (
              <p role="alert" className="text-xs text-[#b91c1c] dark:text-[#fca5a5]">
                {likeError}
              </p>
            )}

            {/* Unified Action Bar: Like, Comment, Listen, WhatsApp, Share, Copy Link */}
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
              leadingControls={
                <>
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    disabled={isTogglingLike}
                    aria-pressed={liked}
                    aria-label={liked ? 'Unlike article' : 'Like article'}
                    className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[3px] text-[11.5px] font-semibold border transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                      liked
                        ? 'border-[#dc2626] bg-[#fef2f2] text-[#b91c1c] dark:border-[#f87171] dark:bg-[#3f1616] dark:text-[#fca5a5]'
                        : 'border-[#e2dfd6] dark:border-[#2e2c27] bg-[#f8f7f3] dark:bg-[#1a1916] text-[#3d3b36] dark:text-[#cfccc4] hover:border-[#dc2626] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c]'
                    }`}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 shrink-0 ${liked ? 'fill-current' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{liked ? 'Liked' : 'Like'}</span>
                    <span className="tabular-nums opacity-90">{formatCompactCount(stats.likes)}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleScrollToComments}
                    aria-label="Jump to comments"
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-[3px] text-[11.5px] font-semibold border border-[#e2dfd6] dark:border-[#2e2c27] bg-[#f8f7f3] dark:bg-[#1a1916] text-[#3d3b36] dark:text-[#cfccc4] hover:border-[#dc2626] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Comment</span>
                    <span className="tabular-nums opacity-90">{formatCompactCount(stats.commentsCount)}</span>
                  </button>
                </>
              }
            />
          </div>

          {/* Hero Visual: Recognizable Job Organization Crest for Jobs, Editorial Photo for News */}
          <figure className="my-7 rounded-xl overflow-hidden border border-[#e4e1d9] dark:border-[#262521]">
            {article.isJob ? (
              <JobOrgVisual
                organization={jobDetails?.organization ?? article.author}
                title={article.headline}
                department={jobDetails?.department}
                summary={article.summary}
                rawCategory={article.displayCategory}
                logoUrl={article.logoUrl}
                variant="banner"
              />
            ) : (
              <ArticleMedia
                src={article.imageUrl}
                fallbackSrc={fallbackImage}
                alt={article.headline}
                variant={article.graphicVariant}
                label={article.graphicLabel}
                aspectClassName="aspect-[16/9]"
                priority
              />
            )}
            {article.imageCaption && !article.isJob && (
              <figcaption className="px-4 py-2.5 text-xs font-serif italic text-[#5a5853] dark:text-[#a8a59e] bg-[#f8f7f3] dark:bg-[#141412]">
                {article.imageCaption}
              </figcaption>
            )}
          </figure>

          {/* Full Available Summary */}
          {article.summary && (
            <div
              translate="yes"
              className="my-6 text-[17.5px] leading-[1.78] text-[#22211e] dark:text-[#eae8e1]"
            >
              <p
                ref={summaryRef}
                className={bodyParagraphs.length === 0 && !article.isJob ? 'editorial-dropcap' : ''}
              >
                {article.summary}
              </p>
            </div>
          )}

          {/* Additional Article Body Paragraphs */}
          {firstHalf.length > 0 && (
            <div
              translate="yes"
              className="space-y-5 text-[17px] leading-[1.82] text-[#242320] dark:text-[#e2e0d8]"
            >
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
            <div
              translate="yes"
              className="space-y-5 text-[17px] leading-[1.82] text-[#242320] dark:text-[#e2e0d8]"
            >
              {secondHalf.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          )}

          {/* Key Highlights for non-job stories */}
          {!article.isJob && article.highlights.length > 0 && (
            <section
              translate="yes"
              aria-label="Key highlights"
              className="my-8 p-5 sm:p-6 rounded-xl bg-[#f5f4ef] dark:bg-[#171614] border border-[#e4e1d9] dark:border-[#2a2925]"
            >
              <h2 className="text-xs font-semibold tracking-wider uppercase text-[#b91c1c] dark:text-[#fb923c] mb-3.5">
                Key Highlights
              </h2>
              <ul className="space-y-2.5 text-[15px] leading-relaxed text-[#22211e] dark:text-[#e6e4dd] list-disc pl-5 marker:text-[#b91c1c] dark:marker:text-[#fb923c]">
                {article.highlights.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Structured Job & Exam Details Card (above the bottom source button) */}
          {article.isJob && (
            <section
              aria-label="Job and exam details"
              className="my-8 rounded-xl border border-[#dcd8ce] dark:border-[#302e28] bg-[#f8f7f3] dark:bg-[#161614] overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[#e4e1d9] dark:border-[#262521] bg-[#f1efe8] dark:bg-[#1c1b18] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-[#dc2626] dark:text-[#fb923c]" />
                  <h2 className="font-serif text-lg font-bold text-[#141413] dark:text-[#f5f4f0]">
                    Job &amp; Exam Details
                  </h2>
                </div>
                {jobDetails?.organization && (
                  <span className="text-xs font-semibold text-[#5a5853] dark:text-[#b5b2aa]">
                    {jobDetails.organization}
                  </span>
                )}
              </div>

              <div className="p-5 space-y-5">
                {/* Dates, Total Vacancies & Key Fields Grid */}
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 rounded-lg bg-white dark:bg-[#121210] border border-[#e6e3db] dark:border-[#262521]">
                    <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#696660] dark:text-[#98958d] mb-1">
                      <Calendar className="w-3.5 h-3.5 text-[#dc2626] dark:text-[#fb923c]" />
                      <span>Application Start Date</span>
                    </dt>
                    <dd className="font-semibold text-[#141413] dark:text-[#f5f4f0] tabular-nums">
                      {renderDateValue(jobDetails?.applicationStartDate)}
                    </dd>
                  </div>

                  <div className="p-3.5 rounded-lg bg-white dark:bg-[#121210] border border-[#e6e3db] dark:border-[#262521]">
                    <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#696660] dark:text-[#98958d] mb-1">
                      <Calendar className="w-3.5 h-3.5 text-[#dc2626] dark:text-[#fb923c]" />
                      <span>Application End Date</span>
                    </dt>
                    <dd className="font-semibold text-[#141413] dark:text-[#f5f4f0] tabular-nums">
                      {renderDateValue(jobDetails?.applicationEndDate)}
                    </dd>
                  </div>

                  <div className="p-3.5 rounded-lg bg-white dark:bg-[#121210] border border-[#e6e3db] dark:border-[#262521]">
                    <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#696660] dark:text-[#98958d] mb-1">
                      <Users className="w-3.5 h-3.5 text-[#dc2626] dark:text-[#fb923c]" />
                      <span>Total Vacancies</span>
                    </dt>
                    <dd className="font-semibold text-[#141413] dark:text-[#f5f4f0] tabular-nums">
                      {typeof totalVacanciesCount === 'number'
                        ? `${totalVacanciesCount.toLocaleString('en-IN')} ${totalVacanciesCount === 1 ? 'Post' : 'Posts'}`
                        : 'Check official notification'}
                    </dd>
                  </div>

                  <div className="p-3.5 rounded-lg bg-white dark:bg-[#121210] border border-[#e6e3db] dark:border-[#262521]">
                    <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#696660] dark:text-[#98958d] mb-1">
                      <MapPin className="w-3.5 h-3.5 text-[#dc2626] dark:text-[#fb923c]" />
                      <span>Location / Pay Scale</span>
                    </dt>
                    <dd className="font-semibold text-[#141413] dark:text-[#f5f4f0]">
                      {jobDetails?.location || article.location || 'India'}
                      {jobDetails?.salaryRange ? ` · ${jobDetails.salaryRange}` : ''}
                    </dd>
                  </div>
                </dl>

                {/* Post-Wise Vacancy Breakdown */}
                {postWiseVacancies.length > 0 && (
                  <div className="rounded-lg border border-[#e6e3db] dark:border-[#262521] bg-white dark:bg-[#121210] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#ece9e1] dark:border-[#24231f] text-[11px] font-bold uppercase tracking-wider text-[#696660] dark:text-[#98958d]">
                      Post-Wise Vacancy Breakdown
                    </div>
                    <ul className="divide-y divide-[#ece9e1] dark:divide-[#22211e]">
                      {postWiseVacancies.map((row, idx) => (
                        <li
                          key={`${row.postName}-${idx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-4 text-sm"
                        >
                          <span className="text-[#2c2b28] dark:text-[#e5e3dc]">{row.postName}</span>
                          <span className="font-bold text-[#141413] dark:text-[#f5f4f0] tabular-nums shrink-0">
                            {row.count.toLocaleString('en-IN')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Education Qualification & Experience */}
                <div className="grid grid-cols-1 gap-3">
                  <div className="p-3.5 rounded-lg bg-white dark:bg-[#121210] border border-[#e6e3db] dark:border-[#262521]">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#696660] dark:text-[#98958d] mb-1">
                      <GraduationCap className="w-3.5 h-3.5 text-[#dc2626] dark:text-[#fb923c]" />
                      <span>Education &amp; Qualification</span>
                    </p>
                    <p className="text-sm leading-relaxed text-[#22211e] dark:text-[#e6e4dd]">
                      {jobDetails?.educationQualification || 'Verify exact eligibility criteria in the official notification.'}
                    </p>
                  </div>

                  {jobDetails?.experienceCriteria && (
                    <div className="p-3.5 rounded-lg bg-white dark:bg-[#121210] border border-[#e6e3db] dark:border-[#262521]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#696660] dark:text-[#98958d] mb-1">
                        Experience Criteria
                      </p>
                      <p className="text-sm leading-relaxed text-[#22211e] dark:text-[#e6e4dd]">
                        {jobDetails.experienceCriteria}
                      </p>
                    </div>
                  )}
                </div>

                {/* Official Action Buttons — hidden gracefully if null */}
                {(safePdfUrl || safeOfficialApplyUrl) && (
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    {safePdfUrl && (
                      <a
                        href={safePdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold tracking-wide border border-[#d6d3ca] dark:border-[#3b3933] bg-white dark:bg-[#1c1b18] text-[#141413] dark:text-[#f5f4f0] hover:border-[#dc2626] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c] transition-colors whitespace-nowrap"
                      >
                        <FileDown className="w-4 h-4 shrink-0" />
                        <span>Download Official PDF</span>
                      </a>
                    )}

                    {safeOfficialApplyUrl && (
                      <a
                        href={safeOfficialApplyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold tracking-wide bg-gradient-to-r from-[#dc2626] to-[#ea580c] hover:from-[#b91c1c] hover:to-[#c2410c] text-white transition-all whitespace-nowrap"
                      >
                        <span>Apply on Official Website</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    )}
                  </div>
                )}

                {/* Verification Disclaimer */}
                <p className="flex items-start gap-2 pt-3 border-t border-[#e4e1d9] dark:border-[#262521] text-xs leading-relaxed text-[#696660] dark:text-[#98958d]">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#d97706] dark:text-[#fbbf24] shrink-0 mt-0.5" />
                  <span>
                    Disclaimer: Please verify all vacancies, eligibility requirements, application fees, and deadlines directly from the official recruitment notification before applying.
                  </span>
                </p>
              </div>
            </section>
          )}

          {/* Explicit Bottom External Source Button */}
          {safeExternalUrl && (
            <div
              translate="no"
              className="mt-8 pt-6 border-t border-[#e4e1d9] dark:border-[#2a2925] flex flex-wrap items-center justify-between gap-4 notranslate"
            >
              <p className="text-xs text-[#696660] dark:text-[#98958d]">
                {article.isJob
                  ? 'Original recruitment report / announcement link.'
                  : sourceHost
                    ? `Summary prepared from original reporting at ${sourceHost}.`
                    : 'Summary prepared from the original published report.'}
              </p>

              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md border border-[#d0ccc2] dark:border-[#3b3933] bg-[#f5f4ef] dark:bg-[#1a1916] text-[#1f1e1c] dark:text-[#e5e3dc] hover:border-[#dc2626] hover:text-[#b91c1c] dark:hover:border-[#fb923c] dark:hover:text-[#fb923c] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                <span>Read Full Original Source</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Live Reader Comments Section under articles/{articleId}/comments */}
          <div translate="no" className="notranslate">
            <CommentsSection
              articleId={article.id}
              onCountChange={handleCommentsCountChange}
            />
          </div>

          {/* Related Stories (always opens in-app inside Reader Modal) */}
          {relatedArticles.length > 0 && (
            <section
              translate="no"
              className="mt-14 pt-8 border-t border-[#e4e1d9] dark:border-[#2a2925] notranslate"
            >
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
