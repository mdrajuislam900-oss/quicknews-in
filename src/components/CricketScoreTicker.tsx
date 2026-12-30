import { ChevronRight, RefreshCw } from 'lucide-react';
import { formatPubDate, isMatchLiveFresh } from '../lib/firebaseRtdb';
import { CricketMatch, MatchStatus } from '../types/news';

interface CricketScoreTickerProps {
  matches: CricketMatch[];
  variant: 'ticker' | 'board';
  mode?: 'firebase' | 'fallback';
  updatedAt?: string | null;
  onOpenSports?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

const STATUS_BADGE: Record<MatchStatus | 'RECENT', { label: string; className: string }> = {
  LIVE: {
    label: 'LIVE',
    className: 'bg-[#dc2626] text-white',
  },
  RECENT: {
    label: 'RECENT',
    className: 'bg-[#6b7280] text-white dark:bg-[#52525b]',
  },
  STUMPS: {
    label: 'STUMPS',
    className: 'bg-[#b45309] text-white dark:bg-[#d97706]',
  },
  RESULT: {
    label: 'RESULT',
    className: 'bg-[#166534] text-white dark:bg-[#15803d]',
  },
  UPCOMING: {
    label: 'UPCOMING',
    className: 'bg-[#0F2942] text-white dark:bg-[#334155]',
  },
};

function getDisplayStatus(
  match: CricketMatch,
  mode: 'firebase' | 'fallback'
): MatchStatus | 'RECENT' {
  if (match.status === 'LIVE' && !isMatchLiveFresh(match, mode)) {
    return 'RECENT';
  }
  return match.status;
}

export function CricketScoreTicker({
  matches,
  variant,
  mode = 'fallback',
  updatedAt = null,
  onOpenSports,
  onRefresh,
  isRefreshing = false,
}: CricketScoreTickerProps) {
  if (matches.length === 0) return null;

  const hasFreshLive = matches.some((m) => isMatchLiveFresh(m, mode));
  const hasStaleLive =
    mode === 'firebase' && matches.some((m) => m.status === 'LIVE' && !isMatchLiveFresh(m, mode));
  const updatedLabel = updatedAt ? formatPubDate(updatedAt) : '';

  const statusText =
    mode === 'fallback'
      ? 'No live feed'
      : hasStaleLive && updatedLabel
        ? `Stale · ${updatedLabel}`
        : updatedLabel
          ? `Updated ${updatedLabel}`
          : 'Live feed';

  /* Compact horizontal strip directly beneath main navigation bar */
  if (variant === 'ticker') {
    return (
      <section
        aria-label={hasFreshLive ? 'Live cricket and IPL scores' : 'Cricket scores and schedule'}
        className="border-b border-[#e4e1d9] dark:border-[#24231f] bg-[#f4f2ec] dark:bg-[#141412]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center gap-3">
          {/* Compact Left Label (only says "LIVE SCORES" when backed by a fresh live feed) */}
          <button
            type="button"
            onClick={onOpenSports}
            className="hidden sm:inline-flex items-center gap-1.5 pr-3 border-r border-[#d6d2c7] dark:border-[#2e2c27] text-[11px] font-bold uppercase tracking-[0.12em] text-[#0F2942] dark:text-[#e5e3dc] hover:text-[#dc2626] dark:hover:text-[#fb923c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {hasFreshLive && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#dc2626] animate-pulse shrink-0"
              />
            )}
            <span>{hasFreshLive ? 'Live Scores' : 'Cricket'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {/* Horizontal Scrollable Match Cards */}
          <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
            {matches.map((match) => {
              const displayStatus = getDisplayStatus(match, mode);
              const badge = STATUS_BADGE[displayStatus];
              const matchTimeLabel =
                mode === 'firebase' && match.updatedAt ? formatPubDate(match.updatedAt) : '';
              return (
                <button
                  key={match.id}
                  type="button"
                  onClick={onOpenSports}
                  className="group shrink-0 text-left bg-white dark:bg-[#1b1a17] border border-[#e2dfd6] dark:border-[#2d2b26] hover:border-[#c9c3b6] dark:hover:border-[#423f38] px-3 py-1.5 transition-colors cursor-pointer min-w-[228px] max-w-[270px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`inline-flex items-center px-1.5 py-[1.5px] rounded-[2px] text-[9.5px] font-extrabold tracking-wider leading-none ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <span className="text-[10px] font-medium text-[#696660] dark:text-[#98958d] truncate">
                      {displayStatus === 'RECENT' && matchTimeLabel
                        ? matchTimeLabel
                        : match.series}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11.5px] leading-snug tabular-nums">
                    <span
                      className={`font-semibold truncate ${
                        match.teamA.isBatting && displayStatus === 'LIVE'
                          ? 'text-[#141413] dark:text-[#f5f4f0]'
                          : 'text-[#524f4a] dark:text-[#a8a59e]'
                      }`}
                    >
                      {match.teamA.code}{' '}
                      {match.teamA.score ? (
                        <strong className="font-bold text-[#141413] dark:text-[#f5f4f0]">
                          {match.teamA.score}
                        </strong>
                      ) : null}
                      {match.teamA.overs ? (
                        <span className="text-[10px] font-normal text-[#76746e] dark:text-[#8c8982] ml-1">
                          ({match.teamA.overs})
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[10px] text-[#9c988f] dark:text-[#5c5953] shrink-0">vs</span>
                    <span
                      className={`font-semibold truncate text-right ${
                        match.teamB.isBatting && displayStatus === 'LIVE'
                          ? 'text-[#141413] dark:text-[#f5f4f0]'
                          : 'text-[#524f4a] dark:text-[#a8a59e]'
                      }`}
                    >
                      {match.teamB.code}{' '}
                      {match.teamB.score ? (
                        <strong className="font-bold text-[#141413] dark:text-[#f5f4f0]">
                          {match.teamB.score}
                        </strong>
                      ) : null}
                      {match.teamB.overs ? (
                        <span className="text-[10px] font-normal text-[#76746e] dark:text-[#8c8982] ml-1">
                          ({match.teamB.overs})
                        </span>
                      ) : null}
                    </span>
                  </div>

                  <p
                    className={`mt-0.5 text-[10.5px] font-medium truncate ${
                      displayStatus === 'LIVE'
                        ? 'text-[#b91c1c] dark:text-[#fb923c]'
                        : 'text-[#5a5853] dark:text-[#a8a59e]'
                    }`}
                  >
                    {match.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right-side compact freshness / live-feed indicator */}
          <span
            className="hidden lg:inline-flex items-center text-[10.5px] font-medium text-[#696660] dark:text-[#98958d] whitespace-nowrap shrink-0 tabular-nums pl-2 border-l border-[#d6d2c7] dark:border-[#2e2c27]"
            title={
              mode === 'fallback'
                ? 'Live match feed is not active; showing schedule preview'
                : updatedLabel
                  ? `Last updated ${updatedLabel}`
                  : 'Connected to live scores feed'
            }
          >
            {statusText}
          </span>
        </div>
      </section>
    );
  }

  /* Expanded Match Center grid rendered inside the Sports tab */
  return (
    <section aria-label="Cricket and IPL match center" className="mb-8">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-5 border-b-2 border-[#141413] dark:border-[#f2f1ed]">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#f5f4f0]">
            {hasFreshLive ? 'Live Cricket & IPL Scores' : 'Cricket & IPL Scoreboard'}
          </h2>
          {hasFreshLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#dc2626] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              Live Updates
            </span>
          ) : mode === 'fallback' ? (
            <span className="inline-flex items-center rounded-sm bg-[#efede7] dark:bg-[#23221e] border border-[#dad6cb] dark:border-[#34322d] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#5a5853] dark:text-[#a8a59e]">
              No Live Feed
            </span>
          ) : hasStaleLive ? (
            <span className="inline-flex items-center rounded-sm bg-[#fef3c7] dark:bg-[#3a2a0b] border border-[#fcd34d] dark:border-[#78350f] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#92400e] dark:text-[#fbbf24]">
              Updates Delayed
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5 text-xs text-[#696660] dark:text-[#98958d] tabular-nums">
          <span>
            {mode === 'fallback'
              ? 'Preview schedule'
              : updatedLabel
                ? `Last updated ${updatedLabel}`
                : `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`}
          </span>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              title="Refresh scores"
              aria-label="Refresh scores"
              className="p-1 text-[#5a5853] hover:text-[#dc2626] dark:text-[#a8a59e] dark:hover:text-[#fb923c] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {matches.map((match) => {
          const displayStatus = getDisplayStatus(match, mode);
          const badge = STATUS_BADGE[displayStatus];
          const hasScores = Boolean(match.teamA.score || match.teamB.score);
          const matchUpdated =
            mode === 'firebase' && match.updatedAt ? formatPubDate(match.updatedAt) : '';

          return (
            <article
              key={match.id}
              className="bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-4 sm:p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e] truncate">
                  {match.series}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-[2px] text-[10px] font-extrabold tracking-wider leading-none shrink-0 ${badge.className}`}
                >
                  {badge.label}
                </span>
              </div>

              <div className="space-y-2 tabular-nums">
                {[match.teamA, match.teamB].map((team) => (
                  <div
                    key={team.code}
                    className="flex items-baseline justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center justify-center w-9 h-6 rounded-[3px] bg-[#f4f2ec] dark:bg-[#1f1e1b] border border-[#e2dfd6] dark:border-[#2f2d28] text-[11px] font-bold text-[#0F2942] dark:text-[#e5e3dc] shrink-0">
                        {team.code}
                      </span>
                      <span
                        className={`truncate ${
                          team.isBatting && displayStatus === 'LIVE'
                            ? 'font-bold text-[#141413] dark:text-[#f5f4f0]'
                            : 'font-medium text-[#4f4d47] dark:text-[#bdbab2]'
                        }`}
                      >
                        {team.name}
                      </span>
                    </div>

                    <div className="text-right shrink-0 whitespace-nowrap">
                      {team.score ? (
                        <>
                          <span className="font-bold text-[#141413] dark:text-[#f5f4f0]">
                            {team.score}
                          </span>
                          {team.overs && (
                            <span className="ml-1.5 text-xs text-[#696660] dark:text-[#98958d]">
                              ({team.overs} ov)
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-[#76746e] dark:text-[#8c8982]">
                          {hasScores ? 'Yet to bat' : 'Scheduled'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-[#efede7] dark:border-[#24231f] flex flex-wrap items-center justify-between gap-2 text-xs">
                <p
                  className={`font-semibold ${
                    displayStatus === 'LIVE'
                      ? 'text-[#b91c1c] dark:text-[#fb923c]'
                      : 'text-[#4f4d47] dark:text-[#bdbab2]'
                  }`}
                >
                  {match.summary}
                </p>
                <span className="text-[11px] text-[#696660] dark:text-[#98958d] truncate">
                  {displayStatus === 'RECENT' && matchUpdated
                    ? `Updated ${matchUpdated}`
                    : match.venue ?? (matchUpdated ? `Updated ${matchUpdated}` : '')}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
