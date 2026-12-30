import { ArrowRight, Eye } from 'lucide-react';
import { useRef } from 'react';
import { getCategoryFallbackImage } from '../lib/categoryFallbackImages';
import { formatViewsLabel } from '../lib/engagementRtdb';
import { formatPubDate, getSourceHost } from '../lib/firebaseRtdb';
import { Article } from '../types/news';
import { ArticleMedia } from './ArticleMedia';
import { ShareTarget } from './ShareModal';
import { StoryActionBar } from './StoryActionBar';

interface ArticleCardProps {
  article: Article;
  onSelect: (article: Article) => void;
  viewsCount?: number;
  speakingId?: string | null;
  isSpeechSupported?: boolean;
  onToggleSpeak?: (id: string, text: string) => void;
  onOpenShareModal?: (target: ShareTarget) => void;
}

export function ArticleCard({
  article,
  onSelect,
  viewsCount = 0,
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
      className="group flex flex-col h-full bg-white dark:bg-[#141412] border border-[#e6e3db] dark:border-[#292824] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.025)] hover:border-[#d3cec2] dark:hover:border-[#3d3b34] hover:shadow-[0_8px_22px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_8px_22px_rgba(0,0,0,0.32)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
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
        {/* Clean editorial metadata line */}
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
              <span className="truncate">
                {isExternal
                  ? sourceHost ?? 'QuickNews IN'
                  : article.readingTimeMinutes > 0
                    ? `${article.readingTimeMinutes} min read`
                    : article.location}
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
