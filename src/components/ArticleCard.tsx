import { ArrowRight, Eye } from 'lucide-react';
import { useRef } from 'react';
import { getCategoryFallbackImage } from '../lib/categoryFallbackImages';
import { formatViewsLabel } from '../lib/engagementRtdb';
import { formatPubDate, getSourceHost } from '../lib/firebaseRtdb';
import { Article } from '../types/news';
import { ArticleMedia } from './ArticleMedia';
import { ShareTarget } from './ShareModal';
import { StoryActionBar } from './StoryActionBar';

export type ArticleCardLayout = 'feature' | 'compact' | 'grid';

interface ArticleCardProps {
  article: Article;
  onSelect: (article: Article) => void;
  layout?: ArticleCardLayout;
  viewsCount?: number;
  excludeFallbackUrls?: string[];
  speakingId?: string | null;
  isSpeechSupported?: boolean;
  onToggleSpeak?: (id: string, text: string) => void;
  onOpenShareModal?: (target: ShareTarget) => void;
}

export function ArticleCard({
  article,
  onSelect,
  layout = 'grid',
  viewsCount = 0,
  excludeFallbackUrls = [],
  speakingId,
  isSpeechSupported = false,
  onToggleSpeak,
  onOpenShareModal,
}: ArticleCardProps) {
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLParagraphElement>(null);

  const formattedDate = formatPubDate(article.publishedAt);
  const categoryLabel = article.displayCategory ?? article.category;
  const sourceHost = getSourceHost(article.externalLink);
  const isExternal = Boolean(article.externalLink);
  const fallbackImage = getCategoryFallbackImage(
    article.isJob ? 'Jobs' : article.category,
    article.region,
    `${categoryLabel} ${article.headline} ${article.summary}`,
    excludeFallbackUrls
  );

  const getSpeakText = () => {
    const h = headlineRef.current?.innerText?.trim() || article.headline;
    const s = summaryRef.current?.innerText?.trim() || article.summary;
    return [h, s].filter(Boolean).join('. ');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(article);
    }
  };

  const sourceLabel = isExternal
    ? sourceHost ?? 'QuickNews IN'
    : article.readingTimeMinutes > 0
      ? `${article.readingTimeMinutes} min read`
      : article.location;

  /* Google Discover-style Compact Horizontal Thumbnail Card (text left, thumbnail right) */
  if (layout === 'compact') {
    return (
      <article
        onClick={() => onSelect(article)}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        className="group flex flex-col gap-3 bg-white dark:bg-[#141412] border border-[#e6e3db] dark:border-[#292824] rounded-[6px] p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-[#cfcac0] dark:hover:border-[#3e3c35] hover:shadow-[0_6px_18px_rgba(0,0,0,0.05)] dark:hover:shadow-[0_6px_18px_rgba(0,0,0,0.3)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
      >
        <div className="flex items-start justify-between gap-4 sm:gap-5">
          {/* Left: Kicker + Headline + Concise Summary */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] mb-1.5">
              <span className="font-bold text-[#b91c1c] dark:text-[#fb923c] whitespace-nowrap">
                {categoryLabel}
              </span>
              {article.region && article.region !== categoryLabel && (
                <>
                  <span aria-hidden="true" className="text-[#b8b4aa] dark:text-[#5c5953]">
                    ·
                  </span>
                  <span className="font-medium text-[#4f4d47] dark:text-[#c7c4bc] truncate">
                    {article.region}
                  </span>
                </>
              )}
              {formattedDate && (
                <>
                  <span aria-hidden="true" className="text-[#b8b4aa] dark:text-[#5c5953]">
                    ·
                  </span>
                  <span className="text-[#696660] dark:text-[#98958d] tabular-nums whitespace-nowrap">
                    {formattedDate}
                  </span>
                </>
              )}
            </div>

            <h3
              ref={headlineRef}
              className="font-serif text-[16.5px] sm:text-[19px] font-bold leading-[1.28] tracking-[-0.01em] text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#fb923c] transition-colors line-clamp-3 [text-wrap:balance]"
            >
              {article.headline}
            </h3>

            {article.summary && (
              <p
                ref={summaryRef}
                className="hidden sm:block mt-1.5 text-[13.5px] leading-relaxed text-[#4f4d47] dark:text-[#bdbab2] line-clamp-2"
              >
                {article.summary}
              </p>
            )}
          </div>

          {/* Right: Crisp Landscape/Square Thumbnail */}
          <div className="w-[104px] sm:w-[168px] md:w-[184px] shrink-0 overflow-hidden rounded-[6px]">
            <ArticleMedia
              src={article.imageUrl}
              fallbackSrc={fallbackImage}
              alt={article.headline}
              variant={article.graphicVariant}
              label={article.graphicLabel}
              aspectClassName="aspect-square sm:aspect-[4/3]"
            />
          </div>
        </div>

        {/* Footer: Source / Views + Action Icons */}
        <div className="pt-2.5 border-t border-[#efede7] dark:border-[#24231f] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 text-xs text-[#696660] dark:text-[#98958d]">
            <span className="font-medium text-[#3f3d38] dark:text-[#cfccc4] truncate">
              {sourceLabel}
            </span>
            <span aria-hidden="true" className="text-[#b8b4aa] dark:text-[#5c5953] shrink-0">
              ·
            </span>
            <span
              className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0"
              title={formatViewsLabel(viewsCount)}
            >
              <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{formatViewsLabel(viewsCount)}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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
              compact
            />
          </div>
        </div>
      </article>
    );
  }

  /* Google Discover-style Large Full-Width Feature / Lead Card */
  if (layout === 'feature') {
    return (
      <article
        onClick={() => onSelect(article)}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        className="group flex flex-col bg-white dark:bg-[#141412] border border-[#e6e3db] dark:border-[#292824] rounded-[6px] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.025)] hover:border-[#cfcac0] dark:hover:border-[#3e3c35] hover:shadow-[0_10px_26px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_10px_26px_rgba(0,0,0,0.34)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
      >
        <ArticleMedia
          src={article.imageUrl}
          fallbackSrc={fallbackImage}
          alt={article.headline}
          variant={article.graphicVariant}
          label={article.graphicLabel}
          aspectClassName="aspect-[16/9]"
        />

        <div className="p-4 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-bold text-[#b91c1c] dark:text-[#fb923c] whitespace-nowrap">
                {categoryLabel}
              </span>
              {article.region && article.region !== categoryLabel && (
                <>
                  <span aria-hidden="true" className="text-[#b8b4aa] dark:text-[#5c5953]">
                    /
                  </span>
                  <span className="font-medium text-[#4f4d47] dark:text-[#c7c4bc] truncate">
                    {article.region}
                  </span>
                </>
              )}
            </div>
            {formattedDate && (
              <span className="text-[#696660] dark:text-[#98958d] tabular-nums whitespace-nowrap shrink-0">
                {formattedDate}
              </span>
            )}
          </div>

          <h3
            ref={headlineRef}
            className="font-serif text-[21px] sm:text-[26px] font-bold leading-[1.2] tracking-[-0.015em] text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#fb923c] transition-colors [text-wrap:balance]"
          >
            {article.headline}
          </h3>

          {article.summary && (
            <p
              ref={summaryRef}
              className="mt-2.5 text-[14.5px] sm:text-[15px] leading-relaxed text-[#4f4d47] dark:text-[#bdbab2] line-clamp-2 max-w-[70ch]"
            >
              {article.summary}
            </p>
          )}

          <div className="mt-4 pt-3.5 border-t border-[#efede7] dark:border-[#24231f] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0 text-[#696660] dark:text-[#98958d]">
                <span className="font-medium text-[#3f3d38] dark:text-[#cfccc4] truncate">
                  {sourceLabel}
                </span>
                <span aria-hidden="true" className="text-[#b8b4aa] dark:text-[#5c5953] shrink-0">
                  ·
                </span>
                <span
                  className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0"
                  title={formatViewsLabel(viewsCount)}
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{formatViewsLabel(viewsCount)}</span>
                </span>
              </div>

              <span className="inline-flex items-center gap-1 font-bold text-[#141413] dark:text-[#f2f1ed] group-hover:text-[#dc2626] dark:group-hover:text-[#fb923c] transition-colors whitespace-nowrap shrink-0">
                Read Story
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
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

  /* Standard Vertical Grid Card */
  return (
    <article
      onClick={() => onSelect(article)}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      className="group flex flex-col h-full bg-white dark:bg-[#141412] border border-[#e6e3db] dark:border-[#292824] rounded-[6px] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.025)] hover:border-[#d3cec2] dark:hover:border-[#3d3b34] hover:shadow-[0_8px_22px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_8px_22px_rgba(0,0,0,0.32)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
    >
      <ArticleMedia
        src={article.imageUrl}
        fallbackSrc={fallbackImage}
        alt={article.headline}
        variant={article.graphicVariant}
        label={article.graphicLabel}
        aspectClassName="aspect-[4/3]"
      />

      <div className="flex flex-col flex-1 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 text-xs mb-2.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-bold text-[#b91c1c] dark:text-[#fb923c] whitespace-nowrap truncate">
              {categoryLabel}
            </span>
            {article.region && article.region !== categoryLabel && (
              <>
                <span aria-hidden="true" className="text-[#b8b4aa] dark:text-[#5c5953]">
                  /
                </span>
                <span className="font-medium text-[#4f4d47] dark:text-[#c7c4bc] truncate">
                  {article.region}
                </span>
              </>
            )}
          </div>
          {formattedDate && (
            <span className="text-[#696660] dark:text-[#98958d] tabular-nums whitespace-nowrap shrink-0">
              {formattedDate}
            </span>
          )}
        </div>

        <h3
          ref={headlineRef}
          className="font-serif text-[18px] sm:text-[19px] font-bold leading-[1.3] tracking-[-0.01em] text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#fb923c] transition-colors [text-wrap:balance]"
        >
          {article.headline}
        </h3>

        {article.summary && (
          <p
            ref={summaryRef}
            className="mt-2.5 text-[13.5px] leading-relaxed text-[#4f4d47] dark:text-[#bdbab2] line-clamp-3 flex-1"
          >
            {article.summary}
          </p>
        )}

        <div className="mt-4 pt-3 border-t border-[#efede7] dark:border-[#24231f] flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-[#696660] dark:text-[#98958d]">
              <span className="truncate">{sourceLabel}</span>
              <span aria-hidden="true" className="text-[#b8b4aa] dark:text-[#5c5953] shrink-0">
                ·
              </span>
              <span
                className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap shrink-0"
                title={formatViewsLabel(viewsCount)}
              >
                <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{formatViewsLabel(viewsCount)}</span>
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-semibold text-[#141413] dark:text-[#f2f1ed] group-hover:text-[#dc2626] dark:group-hover:text-[#fb923c] transition-colors whitespace-nowrap shrink-0">
              Read More
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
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
            compact
          />
        </div>
      </div>
    </article>
  );
}
