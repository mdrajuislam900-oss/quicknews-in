import { Briefcase, Calendar, ExternalLink, GraduationCap, MapPin } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatRelativeTime, formatShortDate, getDaysRemaining } from '../lib/firebaseRtdb';
import {
  JOB_FILTER_CATEGORIES,
  JobFilterCategory,
  JobListing,
} from '../types/news';

interface JobsBoardProps {
  jobs: JobListing[];
  searchQuery: string;
  onClearGlobalSearch: () => void;
}

const CATEGORY_BADGE_STYLE: Record<JobListing['category'], string> = {
  'Govt/PSU':
    'bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe] dark:bg-[#172554]/50 dark:text-[#93c5fd] dark:border-[#1e3a8a]',
  'Field & Ops':
    'bg-[#fef3c7] text-[#92400e] border-[#fde68a] dark:bg-[#451a03]/50 dark:text-[#fcd34d] dark:border-[#78350f]',
  Private:
    'bg-[#f0fdf4] text-[#166534] border-[#bbf7d0] dark:bg-[#052e16]/50 dark:text-[#86efac] dark:border-[#14532d]',
};

export function JobsBoard({ jobs, searchQuery, onClearGlobalSearch }: JobsBoardProps) {
  const [selectedFilter, setSelectedFilter] = useState<JobFilterCategory>('All Jobs');

  const counts = useMemo(() => {
    const map: Record<JobFilterCategory, number> = {
      'All Jobs': jobs.length,
      'Govt/PSU': 0,
      'Field & Ops': 0,
      Private: 0,
    };
    jobs.forEach((job) => {
      map[job.category] += 1;
    });
    return map;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesCat = selectedFilter === 'All Jobs' || job.category === selectedFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.organization.toLowerCase().includes(q) ||
        (job.department ?? '').toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        job.qualification.toLowerCase().includes(q) ||
        job.category.toLowerCase().includes(q)
      );
    });
  }, [jobs, selectedFilter, searchQuery]);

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
                {jobs.length} active openings
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#141413] dark:text-[#f5f4f0]">
              Active Openings Across West Bengal &amp; India
            </h1>
            <p className="mt-1.5 text-sm text-[#4f4d47] dark:text-[#bdbab2] max-w-2xl">
              Curated government, PSU, utility field roles, and private-sector positions linking directly to verified application portals.
            </p>
          </div>

          <div className="text-xs text-[#696660] dark:text-[#98958d] md:text-right shrink-0">
            Verify eligibility &amp; fees on the official notice before applying.
          </div>
        </div>

        {/* Interactive Category Filter Pills */}
        <div
          role="tablist"
          aria-label="Filter jobs by category"
          className="mt-5 pt-4 border-t border-[#ece9e1] dark:border-[#24231f] flex flex-wrap items-center gap-2"
        >
          {JOB_FILTER_CATEGORIES.map((category) => {
            const isActive = selectedFilter === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSelectedFilter(category)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                  isActive
                    ? 'bg-[#141413] text-white border-[#141413] dark:bg-[#f5f4f0] dark:text-[#141413] dark:border-[#f5f4f0]'
                    : 'bg-[#f6f5f1] text-[#3f3d38] border-[#ddd9ce] hover:border-[#b9b4a6] dark:bg-[#1c1b18] dark:text-[#d0cdc5] dark:border-[#32302b] dark:hover:border-[#4b4840]'
                }`}
              >
                <span>{category}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    isActive ? 'opacity-80' : 'text-[#76746e] dark:text-[#8f8c85]'
                  }`}
                >
                  {counts[category]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-baseline justify-between gap-4 pb-3 mb-6 border-b border-[#141413] dark:border-[#f2f1ed]">
        <h2 className="font-serif text-xl font-bold text-[#141413] dark:text-[#f5f4f0]">
          {searchQuery.trim() ? 'Matching Openings' : selectedFilter}
        </h2>
        <span className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e] tabular-nums">
          {filteredJobs.length} {filteredJobs.length === 1 ? 'listing' : 'listings'}
        </span>
      </div>

      {filteredJobs.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-[#141412] border border-dashed border-[#d5d1c6] dark:border-[#32302b]">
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
            const daysLeft = getDaysRemaining(job.lastDate);
            const closingSoon = daysLeft >= 0 && daysLeft <= 10;

            return (
              <article
                key={job.id}
                className="flex flex-col h-full bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.025)] hover:border-[#cfcac0] dark:hover:border-[#3e3c35] hover:shadow-[0_8px_22px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_8px_22px_rgba(0,0,0,0.3)] transition-all duration-200"
              >
                {/* Top Row: Category Badge & Posted Time */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded-sm border whitespace-nowrap ${CATEGORY_BADGE_STYLE[job.category]}`}
                  >
                    {job.category}
                  </span>
                  <span className="text-[11px] font-medium text-[#696660] dark:text-[#98958d] tabular-nums whitespace-nowrap">
                    Posted {formatRelativeTime(job.postedAt)}
                  </span>
                </div>

                {/* Title & Organization */}
                <h3 className="font-serif text-[19px] font-bold leading-snug text-[#141413] dark:text-[#f5f4f0] [text-wrap:balance]">
                  {job.title}
                </h3>
                <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-[#b91c1c] dark:text-[#fb923c]">
                  <Briefcase className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{job.organization}</span>
                </p>
                {job.department && (
                  <p className="mt-0.5 text-xs text-[#696660] dark:text-[#98958d] truncate">
                    {job.department}
                  </p>
                )}

                <p className="mt-3 text-[13.5px] leading-relaxed text-[#4f4d47] dark:text-[#c7c4bc] flex-1">
                  {job.summary}
                </p>

                {/* Structured Details Grid */}
                <dl className="mt-4 pt-3.5 border-t border-[#efede7] dark:border-[#24231f] space-y-2 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#76746e] dark:text-[#8f8c85] shrink-0 mt-0.5" />
                    <dt className="sr-only">Location</dt>
                    <dd className="text-[#2c2b28] dark:text-[#e5e3dc]">{job.location}</dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <GraduationCap className="w-3.5 h-3.5 text-[#76746e] dark:text-[#8f8c85] shrink-0 mt-0.5" />
                    <dt className="sr-only">Qualification</dt>
                    <dd className="text-[#3f3d38] dark:text-[#d2cfc7]">{job.qualification}</dd>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#76746e] dark:text-[#8f8c85] shrink-0" />
                      <dt className="text-[#696660] dark:text-[#98958d]">Last Date:</dt>
                      <dd className="font-semibold text-[#141413] dark:text-[#f5f4f0] tabular-nums">
                        {formatShortDate(job.lastDate)}
                      </dd>
                    </div>
                    {closingSoon && (
                      <span className="text-[11px] font-semibold text-[#b91c1c] dark:text-[#fca5a5]">
                        Closing soon ({daysLeft === 0 ? 'today' : `${daysLeft}d left`})
                      </span>
                    )}
                  </div>
                </dl>

                {/* Bottom Action Footer */}
                <div className="mt-5 pt-4 flex items-center justify-between gap-3 border-t border-[#efede7] dark:border-[#24231f]">
                  <div className="min-w-0 text-xs">
                    {job.vacancies && (
                      <p className="font-semibold text-[#1f1e1c] dark:text-[#e5e3dc] tabular-nums truncate">
                        {job.vacancies}
                      </p>
                    )}
                    {job.salaryRange && (
                      <p className="text-[11px] text-[#696660] dark:text-[#98958d] truncate">
                        {job.salaryRange}
                      </p>
                    )}
                  </div>

                  <a
                    href={job.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-gradient-to-r from-[#dc2626] to-[#ea580c] hover:from-[#b91c1c] hover:to-[#c2410c] text-white text-xs font-bold tracking-wide transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#141412]"
                  >
                    <span>Apply Now</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
