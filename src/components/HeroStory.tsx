import { ArrowRight, Eye, Heart, MessageSquare } from 'lucide-react';
import { useRef } from 'react';
import { getCategoryFallbackImage } from '../lib/categoryFallbackImages';
import { formatCompactCount, formatViewsLabel } from '../lib/engagementRtdb';
import { formatPubDate, getSourceHost } from '../lib/firebaseRtdb';
import { Article } from '../types/news';
import { ArticleMedia } from './ArticleMedia';
import { ShareTarget } from './ShareModal';
import { StoryActionBar } from './StoryActionBar';

interface HeroStoryProps {
  article: Article;
  badgeText?: string;
  viewsCount?: number;
  likesCount?: number;
  commentsCount?: number;
  onSelect: (article: Article) => void;
  speakingId?: string | null;
  isSpeechSupported?: boolean;
  onToggleSpeak?: (id: string, text: string) => void;
  onOpenShareModal?: (target: ShareTarget) => void;
}

export function HeroStory({
  article,
  badgeText,
  viewsCount = 0,
  likesCount = 0,
  commentsCount = 0,
  onSelect,
  speakingId,
  isSpeechSupported = false,
  onToggleSpeak,
  onOpenShareModal,
}: HeroStoryProps) {
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLParagraphElement>(null);

  const effectiveBadge =
    badgeText ??
    (article.category === 'WB'
      ? 'West Bengal Desk'
      : article.isTopStory
        ? "Today's Top Stories"
        : undefined);

  const formattedDate = formatPubDate(article.publishedAt);
  const categoryLabel = article.displayCategory ?? article.category;
  const sourceHost = getSourceHost(article.externalLink);
  const isExternal = Boolean(article.externalLink);
  const fallbackImage = getCategoryFallbackImage(
    article.category,
    article.region,
    `${categoryLabel} ${article.headline} ${article.summary}`
  );

  const getSpeakText = () => {
    const h = headlineRef.current?.innerText?.trim() || article.headline;
    const s = summaryRef.current?.innerText?.trim() || article.summary;
    return [h, s].filter(Boolean).join('. ');
  };

  return (
    <article
      onClick={() => onSelect(article)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(article);
        }
      }}
      role="button"
      tabIndex={0}
      className="group grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-4 sm:p-5 lg:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_28px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_10px_28px_rgba(0,0,0,0.35)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
    >
      {/* Large Editorial Media */}
      <div className="lg:col-span-7 overflow-hidden">
        <ArticleMedia
          src={article.imageUrl}
          fallbackSrc={fallbackImage}
          alt={article.headline}
          variant={article.graphicVariant}
          label={article.graphicLabel}
          aspectClassName="aspect-[16/9]"
          priority
        />
      </div>

      {/* Hero Editorial Copy */}
      <div className="lg:col-span-5 flex flex-col justify-between py-1">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium mb-3.5">
            {effectiveBadge && (
              <span className="inline-flex items-center rounded-sm bg-gradient-to-r from-[#dc2626] to-[#ea580c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white whitespace-nowrap">
                {effectiveBadge}
              </span>
            )}
            <span className="text-[#b91c1c] dark:text-[#fb923c] font-semibold tracking-wide">
              {categoryLabel}
              {article.region && article.region !== categoryLabel ? ` · ${article.region}` : ''}
            </span>
            {formattedDate && (
              <>
                <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                  ·
                </span>
                <span className="text-[#5a5853] dark:text-[#a8a59e] tabular-nums">
                  {formattedDate}
                </span>
              </>
            )}
          </div>

          <h1
            ref={headlineRef}
            className="font-serif text-[clamp(1.75rem,2.9vw,2.55rem)] font-bold leading-[1.15] tracking-tight text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#fb923c] transition-colors [text-wrap:balance]"
          >
            {article.headline}
          </h1>

          {article.summary && (
            <p
              ref={summaryRef}
              className="mt-4 text-[15px] leading-relaxed text-[#474540] dark:text-[#c7c4bc] line-clamp-3"
            >
              {article.summary}
            </p>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-[#ece9e1] dark:border-[#24231f] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5a5853] dark:text-[#a8a59e] min-w-0">
              {isExternal ? (
                <span className="font-medium text-[#3f3d38] dark:text-[#d2cfc7] truncate">
                  {sourceHost ? `Source: ${sourceHost}` : 'QuickNews IN Summary'}
                </span>
              ) : (
                <span className="truncate">
                  <span className="font-semibold text-[#1f1e1c] dark:text-[#e5e3dc]">
                    {article.author}
                  </span>
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  <span>{article.location}</span>
                  {article.readingTimeMinutes > 0 && (
                    <>
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span className="tabular-nums">{article.readingTimeMinutes} min read</span>
                    </>
                  )}
                </span>
              )}
              <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0">
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{formatViewsLabel(viewsCount)}</span>
              </span>
              <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0">
                <Heart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{formatCompactCount(likesCount)}</span>
              </span>
              <span aria-hidden="true" className="text-[#a8a59e] dark:text-[#5c5953]">
                ·
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0">
                <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{formatCompactCount(commentsCount)}</span>
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#dc2626] dark:text-[#fb923c] group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
              Read Story
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>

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
      </div>
    </article>
  );
}
