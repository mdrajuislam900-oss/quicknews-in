import { useEffect, useMemo, useState } from 'react';
import { AdminDraftDrawer } from './components/AdminDraftDrawer';
import { AdSlot } from './components/AdSlot';
import { ArticleCard } from './components/ArticleCard';
import { ArticleReader } from './components/ArticleReader';
import { CricketScoreTicker } from './components/CricketScoreTicker';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroStory } from './components/HeroStory';
import { JobsBoard } from './components/JobsBoard';
import { LegalModal, LegalPageId } from './components/LegalModal';
import {
  fetchArticles,
  fetchDrafts,
  fetchJobs,
  fetchLiveScores,
  formatRelativeTime,
} from './lib/firebaseRtdb';
import {
  Article,
  CricketMatch,
  DraftArticle,
  JobListing,
  NewsCategory,
  WB_REGION_FILTERS,
  WBRegionFilter,
} from './types/news';

export default function App() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [liveScores, setLiveScores] = useState<CricketMatch[]>([]);
  const [drafts, setDrafts] = useState<DraftArticle[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState<NewsCategory>('Top News');
  const [wbRegion, setWbRegion] = useState<WBRegionFilter>('All WB');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [activeLegalPage, setActiveLegalPage] = useState<LegalPageId | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  // Sync light/dark theme class on <html> and persist user preference.
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('bharat-pulse-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors.
    }
  }, [isDark]);

  // Load articles (/articles), jobs (/jobs), live_scores (/live_scores), and drafts (/drafts) from Firebase RTDB with fallback.
  useEffect(() => {
    let active = true;
    async function load() {
      const [articleRes, jobRes, scoreRes, draftRes] = await Promise.all([
        fetchArticles(),
        fetchJobs(),
        fetchLiveScores(),
        fetchDrafts(),
      ]);
      if (!active) return;
      setArticles(articleRes.articles);
      setJobs(jobRes.jobs);
      setLiveScores(scoreRes.matches);
      setDrafts(draftRes.drafts);
      setIsLoading(false);

      // Deep-link support when shared URLs include ?story=slug
      const storySlug = new URLSearchParams(window.location.search).get('story');
      if (storySlug) {
        const match = articleRes.articles.find((a) => a.slug === storySlug);
        if (match) setSelectedArticle(match);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  // Sort strictly by latest timestamp so Top News & every desk stay current.
  const sortedArticles = useMemo(() => {
    return [...articles].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }, [articles]);

  // Filter stories by active category, WB sub-region, and search query.
  const filteredArticles = useMemo(() => {
    if (activeCategory === 'Jobs') return [];
    const query = searchQuery.trim().toLowerCase();

    return sortedArticles.filter((article) => {
      if (activeCategory === 'WB') {
        if (article.category !== 'WB') return false;
        if (wbRegion !== 'All WB') {
          const matchesRegion =
            article.region === wbRegion ||
            article.location.toLowerCase().includes(wbRegion.toLowerCase()) ||
            (wbRegion === 'North Bengal' &&
              (article.location.toLowerCase().includes('malda') ||
                article.location.toLowerCase().includes('siliguri')));
          if (!matchesRegion) return false;
        }
      } else if (activeCategory !== 'Top News') {
        if (article.category !== activeCategory) return false;
      }

      if (!query) return true;
      return (
        article.headline.toLowerCase().includes(query) ||
        article.summary.toLowerCase().includes(query) ||
        article.category.toLowerCase().includes(query) ||
        article.author.toLowerCase().includes(query) ||
        article.location.toLowerCase().includes(query) ||
        (article.region ?? '').toLowerCase().includes(query)
      );
    });
  }, [sortedArticles, activeCategory, wbRegion, searchQuery]);

  // Hero story displays on Top News (latest breaking) and WB (lead state story) when not searching.
  const showHero =
    !searchQuery.trim() && (activeCategory === 'Top News' || activeCategory === 'WB');

  const heroArticle = useMemo(() => {
    if (!showHero || filteredArticles.length === 0) return null;
    if (activeCategory === 'Top News') {
      return filteredArticles.find((a) => a.featured) ?? filteredArticles[0];
    }
    return filteredArticles[0];
  }, [showHero, activeCategory, filteredArticles]);

  const gridArticles = useMemo(() => {
    if (!heroArticle) return filteredArticles;
    return filteredArticles.filter((a) => a.id !== heroArticle.id);
  }, [filteredArticles, heroArticle]);

  const mostReadArticles = useMemo(() => {
    return sortedArticles.slice(0, 5);
  }, [sortedArticles]);

  const relatedArticles = useMemo(() => {
    if (!selectedArticle) return [];
    const sameCategory = sortedArticles.filter(
      (a) => a.id !== selectedArticle.id && a.category === selectedArticle.category
    );
    const others = sortedArticles.filter(
      (a) => a.id !== selectedArticle.id && a.category !== selectedArticle.category
    );
    return [...sameCategory, ...others].slice(0, 2);
  }, [sortedArticles, selectedArticle]);

  const handleSelectCategory = (category: NewsCategory) => {
    setActiveCategory(category);
    if (category === 'WB') {
      setWbRegion('All WB');
    }
  };

  const handleDraftPublished = (publishedArticle: Article, draftId: string) => {
    setArticles((prev) => [publishedArticle, ...prev.filter((a) => a.id !== publishedArticle.id)]);
    setDrafts((prev) => prev.filter((d) => d.id !== draftId));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f9f8f4] text-[#141413] dark:bg-[#0e0e0d] dark:text-[#f2f1ed] transition-colors duration-200">
      <Header
        activeCategory={activeCategory}
        onSelectCategory={handleSelectCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isSearchOpen={isSearchOpen}
        onToggleSearch={() => {
          setIsSearchOpen((prev) => {
            if (prev) setSearchQuery('');
            return !prev;
          });
        }}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />

      {/* Sleek Compact Live Cricket & IPL Scores Horizontal Ticker */}
      {!isLoading && liveScores.length > 0 && activeCategory !== 'Sports' && (
        <CricketScoreTicker
          matches={liveScores}
          variant="ticker"
          onOpenSports={() => {
            handleSelectCategory('Sports');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* Top Leaderboard Ad Slot (Non-Intrusive, AdSense-Ready) */}
      <div className="border-b border-[#e8e5dd] dark:border-[#22211e] bg-[#f4f2ec] dark:bg-[#121210]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <AdSlot variant="leaderboard" slotId="top-leaderboard-banner" />
        </div>
      </div>

      {/* Main Newsroom Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
        {isLoading ? (
          <div className="space-y-8 animate-pulse" aria-label="Loading newsroom">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 aspect-[16/9] bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
              <div className="lg:col-span-5 space-y-4 py-2">
                <div className="h-4 w-28 bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
                <div className="h-10 w-full bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
                <div className="h-10 w-4/5 bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
                <div className="h-20 w-full bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-3">
                  <div className="aspect-[4/3] bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
                  <div className="h-4 w-20 bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
                  <div className="h-6 w-full bg-[#e8e5dd] dark:bg-[#1e1d1a]" />
                </div>
              ))}
            </div>
          </div>
        ) : activeCategory === 'Jobs' ? (
          /* Dedicated Jobs & Recruitment Board + Desktop Sticky Sidebar */
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-9">
            <div className="xl:col-span-9 min-w-0">
              <JobsBoard
                jobs={jobs}
                searchQuery={searchQuery}
                onClearGlobalSearch={() => setSearchQuery('')}
              />
            </div>

            <aside className="xl:col-span-3 space-y-8">
              <div className="xl:sticky xl:top-40 space-y-8">
                <section aria-label="Latest headlines">
                  <h2 className="font-serif text-lg font-bold pb-2.5 mb-4 border-b-2 border-[#141413] dark:border-[#f2f1ed] text-[#141413] dark:text-[#f5f4f0]">
                    Top Headlines
                  </h2>
                  <ol className="divide-y divide-[#e4e1d9] dark:divide-[#2a2925]">
                    {mostReadArticles.slice(0, 4).map((story, idx) => (
                      <li key={story.id} className="py-3 first:pt-1">
                        <button
                          type="button"
                          onClick={() => setSelectedArticle(story)}
                          className="group flex items-start gap-3 text-left w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                        >
                          <span className="font-serif text-base font-bold text-[#dc2626] dark:text-[#fb923c] tabular-nums w-4 shrink-0 leading-snug">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-serif text-[14px] font-bold leading-snug text-[#141413] dark:text-[#f2f1ed] group-hover:text-[#dc2626] dark:group-hover:text-[#fb923c] transition-colors line-clamp-2">
                              {story.headline}
                            </p>
                            <p className="mt-1 text-[11px] text-[#696660] dark:text-[#98958d]">
                              {story.category} · {formatRelativeTime(story.publishedAt)}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>

                <AdSlot
                  variant="sidebar-rectangle"
                  slotId="sidebar-sticky-rectangle-jobs"
                />
              </div>
            </aside>
          </div>
        ) : (
          <>
            {/* Dedicated West Bengal Desk Filter Header */}
            {activeCategory === 'WB' && (
              <section
                aria-label="West Bengal desk header"
                className="bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-5 sm:p-6 mb-7"
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="inline-flex items-center rounded-sm bg-gradient-to-r from-[#dc2626] to-[#ea580c] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        West Bengal Desk
                      </span>
                      <span className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e]">
                        Kolkata · North Bengal · Malda · Civic &amp; Power
                      </span>
                    </div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#141413] dark:text-[#f5f4f0]">
                      Statewide Reports &amp; Regional Dispatches
                    </h2>
                  </div>
                </div>

                <div
                  role="tablist"
                  aria-label="Filter West Bengal stories by region"
                  className="mt-4 pt-4 border-t border-[#ece9e1] dark:border-[#24231f] flex flex-wrap items-center gap-2"
                >
                  {WB_REGION_FILTERS.map((region) => {
                    const isActive = wbRegion === region;
                    return (
                      <button
                        key={region}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setWbRegion(region)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                          isActive
                            ? 'bg-[#141413] text-white border-[#141413] dark:bg-[#f5f4f0] dark:text-[#141413] dark:border-[#f5f4f0]'
                            : 'bg-[#f6f5f1] text-[#3f3d38] border-[#ddd9ce] hover:border-[#b9b4a6] dark:bg-[#1c1b18] dark:text-[#d0cdc5] dark:border-[#32302b]'
                        }`}
                      >
                        {region}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Featured Hero Story */}
            {heroArticle && (
              <section aria-label="Featured story" className="mb-9">
                <HeroStory
                  article={heroArticle}
                  badgeText={
                    activeCategory === 'Top News'
                      ? "Today's Top Stories"
                      : activeCategory === 'WB'
                        ? 'West Bengal Lead'
                        : undefined
                  }
                  onSelect={setSelectedArticle}
                />
              </section>
            )}

            {/* Main 3-Column Grid + Desktop Sticky Sidebar */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-9">
              <section aria-label="Latest news" className="xl:col-span-9 min-w-0">
                {/* Expanded Live Cricket & IPL Match Center inside Sports tab */}
                {activeCategory === 'Sports' && liveScores.length > 0 && (
                  <CricketScoreTicker matches={liveScores} variant="board" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-6 border-b-2 border-[#141413] dark:border-[#f2f1ed]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#f5f4f0]">
                      {searchQuery.trim()
                        ? 'Search Results'
                        : activeCategory === 'Top News'
                          ? "Today's Top Stories"
                          : activeCategory === 'WB'
                            ? wbRegion === 'All WB'
                              ? 'More From West Bengal'
                              : `${wbRegion} Updates`
                            : activeCategory}
                    </h2>
                    {activeCategory === 'Top News' && !searchQuery.trim() && (
                      <span className="inline-flex items-center rounded-sm bg-[#fee2e2] dark:bg-[#3f1616] border border-[#fecaca] dark:border-[#7f1d1d] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#b91c1c] dark:text-[#fca5a5]">
                        India &amp; WB · Latest First
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e] tabular-nums whitespace-nowrap">
                    {gridArticles.length} {gridArticles.length === 1 ? 'story' : 'stories'}
                  </span>
                </div>

                {gridArticles.length === 0 ? (
                  <div className="py-16 text-center bg-white dark:bg-[#141412] border border-dashed border-[#d5d1c6] dark:border-[#32302b]">
                    <p className="font-serif text-xl text-[#141413] dark:text-[#f2f1ed]">
                      No stories matched your filter.
                    </p>
                    <p className="mt-2 text-sm text-[#5a5853] dark:text-[#a8a59e]">
                      Try another keyword or switch back to Top News.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('Top News');
                        setWbRegion('All WB');
                        setSearchQuery('');
                      }}
                      className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-[#dc2626] hover:bg-[#b91c1c] transition-colors cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {gridArticles.map((article) => (
                      <ArticleCard
                        key={article.id}
                        article={article}
                        onSelect={setSelectedArticle}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Desktop Sticky Sidebar: Most Read + Quick Jobs Promo + AdSense Rectangle */}
              <aside className="xl:col-span-3 space-y-8">
                <div className="xl:sticky xl:top-40 space-y-7">
                  <section aria-label="Most read">
                    <h2 className="font-serif text-lg font-bold pb-2.5 mb-4 border-b-2 border-[#141413] dark:border-[#f2f1ed] text-[#141413] dark:text-[#f5f4f0]">
                      Most Read
                    </h2>
                    <ol className="divide-y divide-[#e4e1d9] dark:divide-[#2a2925]">
                      {mostReadArticles.map((story, idx) => (
                        <li key={story.id} className="py-3 first:pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedArticle(story)}
                            className="group flex items-start gap-3 text-left w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                          >
                            <span className="font-serif text-lg font-bold text-[#dc2626] dark:text-[#fb923c] tabular-nums w-5 shrink-0 leading-snug">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-serif text-[14.5px] font-bold leading-snug text-[#141413] dark:text-[#f2f1ed] group-hover:text-[#dc2626] dark:group-hover:text-[#fb923c] transition-colors line-clamp-2">
                                {story.headline}
                              </p>
                              <p className="mt-1 text-[11px] text-[#696660] dark:text-[#98958d]">
                                {story.category} · {formatRelativeTime(story.publishedAt)}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ol>
                  </section>

                  {/* Compact Latest Jobs Cross-Link */}
                  <section className="bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-4">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#dc2626] dark:text-[#fb923c]">
                        Jobs Board
                      </span>
                      <span className="text-[11px] text-[#696660] dark:text-[#98958d] tabular-nums">
                        {jobs.length} active
                      </span>
                    </div>
                    <p className="font-serif text-[15px] font-bold leading-snug text-[#141413] dark:text-[#f5f4f0]">
                      WBPSC, WBSEDCL, Railway &amp; Private Openings
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('Jobs');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="mt-3 w-full py-2 text-xs font-bold text-[#141413] dark:text-[#f5f4f0] bg-[#f4f2ec] dark:bg-[#1f1e1b] border border-[#ddd9ce] dark:border-[#34322d] hover:border-[#dc2626] dark:hover:border-[#fb923c] transition-colors cursor-pointer"
                    >
                      Browse All Jobs
                    </button>
                  </section>

                  {/* Sticky Sidebar Rectangle Ad Slot */}
                  <AdSlot
                    variant="sidebar-rectangle"
                    slotId="sidebar-sticky-rectangle"
                  />
                </div>
              </aside>
            </div>
          </>
        )}
      </main>

      <Footer
        onSelectCategory={handleSelectCategory}
        onOpenLegal={(page) => setActiveLegalPage(page)}
        onOpenAdmin={() => setIsAdminOpen(true)}
        draftCount={drafts.length}
      />

      {/* Full Article Distraction-Free Reader */}
      {selectedArticle && (
        <ArticleReader
          article={selectedArticle}
          relatedArticles={relatedArticles}
          onClose={() => setSelectedArticle(null)}
          onSelectArticle={setSelectedArticle}
        />
      )}

      {/* AdSense-Compliant Legal & Info Modal */}
      <LegalModal
        activePage={activeLegalPage}
        onSelectPage={setActiveLegalPage}
        onClose={() => setActiveLegalPage(null)}
      />

      {/* Subtle Footer-Triggered Editorial Admin / Draft Preview Drawer */}
      <AdminDraftDrawer
        isOpen={isAdminOpen}
        drafts={drafts}
        onClose={() => setIsAdminOpen(false)}
        onDraftPublished={handleDraftPublished}
      />
    </div>
  );
}
