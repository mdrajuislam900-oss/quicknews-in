import { ArrowRight, ExternalLink } from 'lucide-react';
import { formatPubDate, getSourceHost } from '../lib/firebaseRtdb';
import { Article } from '../types/news';
import { ArticleMedia } from './ArticleMedia';

interface ArticleCardProps {
  article: Article;
  onSelect: (article: Article) => void;
}

export function ArticleCard({ article, onSelect }: ArticleCardProps) {
  const formattedDate = formatPubDate(article.publishedAt);
  const categoryLabel = article.displayCategory ?? article.category;
  const sourceHost = getSourceHost(article.externalLink);
  const isExternal = Boolean(article.externalLink);

  const cardClassName =
    'group flex flex-col h-full bg-white dark:bg-[#141412] border border-[#e6e3db] dark:border-[#292824] overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.025)] hover:border-[#d3cec2] dark:hover:border-[#3d3b34] hover:shadow-[0_8px_22px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_8px_22px_rgba(0,0,0,0.32)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]';

  const content = (
    <>
      <ArticleMedia
        src={article.imageUrl}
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

        <h3 className="font-serif text-[18px] sm:text-[19px] font-bold leading-[1.3] tracking-[-0.01em] text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#fb923c] transition-colors [text-wrap:balance]">
          {article.headline}
        </h3>

        {article.summary && (
          <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#4f4d47] dark:text-[#bdbab2] line-clamp-3 flex-1">
            {article.summary}
          </p>
        )}

        <div className="mt-4 pt-3 border-t border-[#efede7] dark:border-[#24231f] flex items-center justify-between gap-3 text-xs">
          <span className="text-[#696660] dark:text-[#98958d] truncate">
            {isExternal
              ? sourceHost ?? 'External source'
              : article.readingTimeMinutes > 0
                ? `${article.readingTimeMinutes} min read`
                : article.location}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#141413] dark:text-[#f2f1ed] group-hover:text-[#dc2626] dark:group-hover:text-[#fb923c] transition-colors whitespace-nowrap shrink-0">
            {isExternal ? (
              <>
                Read Story
                <ExternalLink className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </>
            ) : (
              <>
                Read More
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </span>
        </div>
      </div>
    </>
  );

  if (isExternal) {
    return (
      <a
        href={article.externalLink}
        target="_blank"
        rel="noopener noreferrer"
        className={cardClassName}
      >
        {content}
      </a>
    );
  }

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
      className={cardClassName}
    >
      {content}
    </article>
  );
}
