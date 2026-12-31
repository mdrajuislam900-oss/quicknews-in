import {
  ArrowRight,
  Briefcase,
  Calendar,
  Eye,
  GraduationCap,
  Heart,
  MapPin,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ArticleStats,
  formatCompactCount,
  formatViewsLabel,
  sanitizeRtdbKey,
} from '../lib/engagementRtdb';
import {
  formatPubDate,
  formatShortDate,
  formatVacanciesSummary,
  getDaysRemaining,
  getSourceHost,
  sanitizeHttpUrl,
} from '../lib/firebaseRtdb';
import { JobListing } from '../types/news';
import { JobOrgVisual } from './JobOrgVisual';

interface JobsBoardProps {
  jobs: JobListing[];
  statsMap?: Record<string, ArticleStats>;
  searchQuery: string;
  onClearGlobalSearch: () => void;
  onSelectJob: (job: JobListing) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

const CATEGORY_BADGE_STYLE: Record<JobListing['category'], string> = {
  'Govt/PSU':
    'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe] dark:bg-[#172554]/50 dark:text-[#93c5fd] dark:border-[#1e3a8a]',
  'Field & Ops':
    'bg-[#fef3c7] text-[#92400e] border-[#fde68a] dark:bg-[#451a03]/50 dark:text-[#fcd34d] dark:border-[#78350f]',
  Private:
    'bg-[#f0fdf4] text-[#166534] border-[#bbf7d0] dark:bg-[#052e16]/50 dark:text-[#86efac] dark:border-[#14532d]',
};

export function JobsBoard({
  jobs,
  statsMap = {},
  searchQuery,
  onClearGlobalSearch,
  onSelectJob,
  onRefresh,
  isRefreshing = false,
}: JobsBoardProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>('All Jobs');

  const filterTabs = useMemo(() => {
    const counts = new Map<string, number>();
    jobs.forEach((job) => {
      const label = job.rawCategory || job.category;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    });

    const tabs = [{ label: 'All Jobs', count: jobs.length }];
    if (counts.size > 1) {
      counts.forEach((count, label) => {
        tabs.push({ label, count });
      });
    }
    return tabs;
  }, [jobs]);

  const activeFilter = filterTabs.some((t) => t.label === selectedFilter)
    ? selectedFilter
    : 'All Jobs';

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      const label = job.rawCategory || job.category;
      const matchesCat = activeFilter === 'All Jobs' || label === activeFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.summary.toLowerCase().includes(q) ||
        (job.organization ?? '').toLowerCase().includes(q) ||
        (job.department ?? '').toLowerCase().includes(q) ||
        (job.location ?? '').toLowerCase().includes(q) ||
        (job.qualification ?? '').toLowerCase().includes(q) ||
        label.toLowerCase().includes(q)
      );
    });
  }, [jobs, activeFilter, searchQuery]);

  return (
    <section aria-label="Jobs and recruitment board" className="min-w-0">
      {/* Authoritative Recruitment Desk Header */}
      <div className="bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-5 sm:p-6 mb-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <span className="inline-flex items-center rounded-sm bg-gradient-to-r from-[#dc2626] to-[#ea580c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Jobs &amp; Recruitment Desk
              </span>
              <span className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e] tabular-nums">
                {jobs.length} {jobs.length === 1 ? 'update' : 'updates'}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#141413] dark:text-[#f5f4f0]">
              Government Jobs &amp; Recruitment Updates
            </h1>
            <p className="mt-1.5 text-sm text-[#4f4d47] dark:text-[#bdbab2] max-w-2xl">
              Click any recruitment update to read the full summary inside QuickNews IN before visiting the official notice.
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <span className="text-xs text-[#696660] dark:text-[#98958d]">
              Verify eligibility &amp; deadlines on the official notice before applying.
            </span>
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#3f3d38] dark:text-[#d2cfc7] bg-[#f6f5f1] dark:bg-[#1c1b18] border border-[#ddd9ce] dark:border-[#32302b] hover:border-[#dc2626] dark:hover:border-[#fb923c] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Refresh Feed</span>
              </button>
            )}
          </div>
        </div>

        {/* Interactive Category Filter Pills */}
        {filterTabs.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter jobs by category"
            className="mt-5 pt-4 border-t border-[#ece9e1] dark:border-[#24231f] flex flex-wrap items-center gap-2"
          >
            {filterTabs.map((tab) => {
              const isActive = activeFilter === tab.label;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedFilter(tab.label)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    isActive
                      ? 'bg-[#141413] text-white border-[#141413] dark:bg-[#f5f4f0] dark:text-[#141413] dark:border-[#f5f4f0]'
                      : 'bg-[#f6f5f1] text-[#3f3d38] border-[#ddd9ce] hover:border-[#b9b4a6] dark:bg-[#1c1b18] dark:text-[#d0cdc5] dark:border-[#32302b] dark:hover:border-[#4b4840]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      isActive ? 'opacity-80' : 'text-[#76746e] dark:text-[#8f8c85]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Results Header */}
      <div className="flex items-baseline justify-between gap-4 pb-3 mb-6 border-b border-[#141413] dark:border-[#f2f1ed]">
        <h2 className="font-serif text-xl font-bold text-[#141413] dark:text-[#f5f4f0]">
          {searchQuery.trim() ? 'Matching Openings' : activeFilter}
        </h2>
        <span className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e] tabular-nums">
          {filteredJobs.length} {filteredJobs.length === 1 ? 'listing' : 'listings'}
        </span>
      </div>

      {jobs.length === 0 ? (
        <div className="py-16 px-6 text-center bg-white dark:bg-[#141412] border border-dashed border-[#d5d1c6] dark:border-[#32302b]">
          <p className="font-serif text-xl text-[#141413] dark:text-[#f2f1ed]">
            No live job updates available right now.
          </p>
          <p className="mt-2 text-sm text-[#5a5853] dark:text-[#a8a59e]">
            Check back soon for the next automated recruitment sync.
          </p>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#dc2626] hover:bg-[#b91c1c] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Check Again</span>
            </button>
          )}
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="py-16 px-6 text-center bg-white dark:bg-[#141412] border border-dashed border-[#d5d1c6] dark:border-[#32302b]">
          <p className="font-serif text-xl text-[#141413] dark:text-[#f2f1ed]">
            No job openings match this filter.
          </p>
          <p className="mt-2 text-sm text-[#5a5853] dark:text-[#a8a59e]">
            Switch category or clear your search term to see all active postings.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedFilter('All Jobs');
              onClearGlobalSearch();
            }}
            className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#dc2626] hover:bg-[#b91c1c] transition-colors cursor-pointer"
          >
            View All Jobs
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {filteredJobs.map((job) => {
            const safeApplyUrl = sanitizeHttpUrl(job.officialApplyUrl ?? job.applyUrl);
            const sourceHost = getSourceHost(safeApplyUrl);
            const postedLabel = formatPubDate(job.postedAt);
            const deadline = job.applicationEndDate ?? job.lastDate ?? null;
            const qualificationLabel = job.educationQualification ?? job.qualification ?? null;
            const hasMetaRows = Boolean(job.location || qualificationLabel || deadline);
            const daysLeft = deadline && /^\d{4}-\d{2}-\d{2}/.test(deadline) ? getDaysRemaining(deadline) : null;
            const closingSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 10;
            const vacancyLabel = formatVacanciesSummary(job.vacancies);
            const jobStats = statsMap[sanitizeRtdbKey(job.id)] ?? {
              views: 0,
              likes: 0,
              commentsCount: 0,
            };

            return (
              <article
                key={job.id}
                onClick={() => onSelectJob(job)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectJob(job);
                  }
                }}
                role="button"
                tabIndex={0}
                className="group flex flex-col h-full bg-white dark:bg-[#161614] border border-[#e4e1d9] dark:border-[#262521] rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.025)] hover:border-[#cfcac0] dark:hover:border-[#3e3c35] hover:shadow-[0_8px_22px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_8px_24px_rgba(0,0,0,0.42)] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
              >
                {/* Accurate Organization Crest / Official Logo Banner (no unrelated stock photos) */}
                <JobOrgVisual
                  organization={job.organization}
                  title={job.title}
                  department={job.department}
                  summary={job.summary}
                  rawCategory={job.rawCategory || job.category}
                  logoUrl={job.logoUrl}
                  variant="banner"
                />

                <div className="flex flex-col flex-1 p-5">
                  {/* Top Row: Category Badge & Posted Time */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded-sm border whitespace-nowrap ${CATEGORY_BADGE_STYLE[job.category]}`}
                    >
                      {job.rawCategory || job.category}
                    </span>
                    {postedLabel && (
                      <span className="text-[11px] font-medium text-[#696660] dark:text-[#98958d] tabular-nums whitespace-nowrap">
                        {postedLabel}
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="font-serif text-[19px] font-bold leading-snug text-[#141413] dark:text-[#f5f4f0] group-hover:text-[#b91c1c] dark:group-hover:text-[#fb923c] transition-colors [text-wrap:balance]">
                    {job.title}
                  </h3>

                  {job.organization && (
                    <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-[#b91c1c] dark:text-[#fb923c]">
                      <Briefcase className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{job.organization}</span>
                    </p>
                  )}
                  {job.department && (
                    <p className="mt-0.5 text-xs text-[#696660] dark:text-[#98958d] truncate">
                      {job.department}
                    </p>
                  )}

                  {job.summary && (
                    <p className="mt-3 text-[13.5px] leading-relaxed text-[#4f4d47] dark:text-[#c7c4bc] line-clamp-3 flex-1">
                      {job.summary}
                    </p>
                  )}

                  {/* Conditional Structured Details */}
                  {hasMetaRows && (
                    <dl className="mt-4 pt-3.5 border-t border-[#efede7] dark:border-[#24231f] space-y-2 text-xs">
                      {job.location && (
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#76746e] dark:text-[#8f8c85] shrink-0 mt-0.5" />
                          <dt className="sr-only">Location</dt>
                          <dd className="text-[#2c2b28] dark:text-[#e5e3dc]">{job.location}</dd>
                        </div>
                      )}
                      {qualificationLabel && (
                        <div className="flex items-start gap-2">
                          <GraduationCap className="w-3.5 h-3.5 text-[#76746e] dark:text-[#8f8c85] shrink-0 mt-0.5" />
                          <dt className="sr-only">Qualification</dt>
                          <dd className="text-[#3f3d38] dark:text-[#d2cfc7] line-clamp-2">{qualificationLabel}</dd>
                        </div>
                      )}
                      {deadline && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#76746e] dark:text-[#8f8c85] shrink-0" />
                            <dt className="text-[#696660] dark:text-[#98958d]">Last Date:</dt>
                            <dd className="font-semibold text-[#141413] dark:text-[#f5f4f0] tabular-nums">
                              {/^\d{4}-\d{2}-\d{2}/.test(deadline) ? formatShortDate(deadline) : deadline}
                            </dd>
                          </div>
                          {closingSoon && (
                            <span className="text-[11px] font-semibold text-[#b91c1c] dark:text-[#fca5a5]">
                              Closing soon ({daysLeft === 0 ? 'today' : `${daysLeft}d left`})
                            </span>
                          )}
                        </div>
                      )}
                    </dl>
                  )}

                  {/* Bottom Action Footer */}
                  <div className="mt-5 pt-4 flex flex-col gap-3 border-t border-[#efede7] dark:border-[#24231f]">
                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#696660] dark:text-[#98958d]">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
                        <span className="inline-flex items-center gap-1" title={formatViewsLabel(jobStats.views)}>
                          <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{formatViewsLabel(jobStats.views)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{formatCompactCount(jobStats.likes)}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{formatCompactCount(jobStats.commentsCount)}</span>
                        </span>
                      </div>
                      {sourceHost && (
                        <span className="text-[11px] truncate max-w-[140px]">
                          {sourceHost}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 text-xs">
                        {vacancyLabel ? (
                          <p className="font-semibold text-[#1f1e1c] dark:text-[#e5e3dc] tabular-nums truncate">
                            {vacancyLabel}
                          </p>
                        ) : job.salaryRange ? (
                          <p className="text-[11px] text-[#696660] dark:text-[#98958d] truncate">
                            {job.salaryRange}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#696660] dark:text-[#98958d] truncate">
                            Open details inside app
                          </p>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#dc2626] to-[#ea580c] group-hover:from-[#b91c1c] group-hover:to-[#c2410c] text-white text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0">
                        <span>View Details</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
