import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { ShareModal, ShareTarget } from './components/ShareModal';
import { useSpeechReader } from './hooks/useSpeechReader';
import { assignVariedImages } from './lib/categoryFallbackImages';
import {
  ArticleStats,
  recordArticleView,
  sanitizeRtdbKey,
  subscribeAllNewsStats,
} from './lib/engagementRtdb';
import {
  fetchDrafts,
  fetchLiveScores,
  fetchQuickNewsFeed,
  formatPubDate,
  formatShortDate,
  formatVacanciesSummary,
  getSourceHost,
  sanitizeHttpUrl,
} from './lib/firebaseRtdb';
import {
  AppLanguage,
  applyGoogleTranslateLanguage,
  getSavedLanguage,
} from './lib/shareAndSpeech';
import {
  Article,
  CricketMatch,
  DraftArticle,
  JobListing,
  NewsCategory,
  WB_REGION_FILTERS,
  WBRegionFilter,
} from './types/news';

function matchesWbRegion(article: Article, wbRegion: WBRegionFilter): boolean {
  if (wbRegion === 'All WB') return true;
  if (article.region === wbRegion) return true;
  const haystack = `${article.headline} ${article.summary} ${article.location}`.toLowerCase();
  if (wbRegion === 'Kolkata') {
    return haystack.includes('kolkata') || haystack.includes('howrah') || haystack.includes('salt lake');
  }
  if (wbRegion === 'North Bengal') {
    return (
      haystack.includes('north bengal') ||
      haystack.includes('siliguri') ||
      haystack.includes('darjeeling') ||
      haystack.includes('jalpaiguri') ||
      haystack.includes('malda') ||
      haystack.includes('cooch behar')
    );
  }
  if (wbRegion === 'Malda') {
    return haystack.includes('malda');
  }
  if (wbRegion === 'Civic & Power') {
    return (
      haystack.includes('power') ||
      haystack.includes('wbsedcl') ||
      haystack.includes('electric') ||
      haystack.includes('water') ||
      haystack.includes('metro') ||
      haystack.includes('civic') ||
      haystack.includes('traffic')
    );
  }
  return false;
}

function jobToArticle(job: JobListing): Article {
  const safeUrl = sanitizeHttpUrl(job.applyUrl);
  const deadline = job.applicationEndDate ?? job.lastDate ?? null;
  const vacancySummary = formatVacanciesSummary(job.vacancies);
  const highlights: string[] = [];
  if (job.organization) highlights.push(`Organization: ${job.organization}`);
  if (job.department) highlights.push(`Department: ${job.department}`);
  if (job.location) highlights.push(`Location: ${job.location}`);
  if (job.educationQualification ?? job.qualification) {
    highlights.push(`Eligibility: ${job.educationQualification ?? job.qualification}`);
  }
  if (vacancySummary) highlights.push(`Vacancies: ${vacancySummary}`);
  if (job.salaryRange) highlights.push(`Compensation: ${job.salaryRange}`);
  if (deadline) {
    highlights.push(
      `Last Date: ${/^\d{4}-\d{2}-\d{2}/.test(deadline) ? formatShortDate(deadline) : deadline}`
    );
  }

  return {
    id: job.id,
    slug: job.id,
    headline: job.title,
    summary: job.summary,
    category: 'India',
    displayCategory: job.rawCategory || job.category || 'Jobs',
    externalLink: safeUrl,
    author: job.organization || getSourceHost(safeUrl) || 'QuickNews IN Jobs Desk',
    location: job.location || 'India',
    publishedAt: job.postedAt,
    readingTimeMinutes: 0,
    imageUrl: job.imageUrl,
    logoUrl: job.logoUrl ?? null,
    graphicVariant: 'economy',
    graphicLabel: job.rawCategory || job.category || 'Jobs',
    highlights,
    body: job.summary ? [job.summary] : [],
    isJob: true,
    jobDetails: {
      pdfUrl: job.pdfUrl ?? null,
      officialApplyUrl: job.officialApplyUrl ?? null,
      applicationStartDate: job.applicationStartDate ?? null,
      applicationEndDate: deadline,
      vacancies: job.vacancies ?? { totalCount: null, postWise: [] },
      educationQualification: job.educationQualification ?? job.qualification ?? null,
      experienceCriteria: job.experienceCriteria ?? null,
      organization: job.organization ?? null,
      department: job.department ?? null,
      location: job.location ?? null,
      salaryRange: job.salaryRange ?? null,
    },
    source: job.source,
  };
}

export default function App() {
  const [topNewsArticles, setTopNewsArticles] = useState<Article[]>([]);
  const [wbArticles, setWbArticles] = useState<Article[]>([]);
  const [globalArticles, setGlobalArticles] = useState<Article[]>([]);
  const [techArticles, setTechArticles] = useState<Article[]>([]);
  const [entertainmentArticles, setEntertainmentArticles] = useState<Article[]>([]);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [feedUpdatedAt, setFeedUpdatedAt] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [liveScores, setLiveScores] = useState<CricketMatch[]>([]);
  const [scoresMode, setScoresMode] = useState<'firebase' | 'fallback'>('fallback');
  const [scoresUpdatedAt, setScoresUpdatedAt] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftArticle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [activeCategory, setActiveCategory] = useState<NewsCategory>('Top News');
  const [wbRegion, setWbRegion] = useState<WBRegionFilter>('All WB');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [activeLegalPage, setActiveLegalPage] = useState<LegalPageId | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [language, setLanguage] = useState<AppLanguage>(() => getSavedLanguage());
  const [newsStats, setNewsStats] = useState<Record<string, ArticleStats>>({});
  const isMountedRef = useRef(true);

  const { speakingId, isSupported: isSpeechSupported, toggleSpeak } = useSpeechReader(language);

  useEffect(() => {
    const unsubscribe = subscribeAllNewsStats((nextStats) => {
      if (isMountedRef.current) {
        setNewsStats(nextStats);
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const getArticleStats = useCallback(
    (articleId: string): ArticleStats | undefined => newsStats[sanitizeRtdbKey(articleId)],
    [newsStats]
  );

  const handleChangeLanguage = useCallback((nextLang: AppLanguage) => {
    setLanguage(nextLang);
    applyGoogleTranslateLanguage(nextLang);
  }, []);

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

  const loadFeed = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }
    setFeedError(null);

    try {
      const feed = await fetchQuickNewsFeed();
      if (!isMountedRef.current) return;
      setTopNewsArticles(feed.topNews);
      setWbArticles(feed.wb);
      setGlobalArticles(feed.global);
      setTechArticles(feed.tech);
      setEntertainmentArticles(feed.entertainment);
      setJobs(feed.jobs);
      setFeedUpdatedAt(feed.updatedAt);

      if (isInitial) {
        const storySlug = new URLSearchParams(window.location.search).get('story');
        if (storySlug) {
          const allItems = [
            ...feed.topNews,
            ...feed.wb,
            ...feed.global,
            ...feed.tech,
            ...feed.entertainment,
          ];
          const match = allItems.find((a) => a.slug === storySlug);
          if (match) {
            setSelectedArticle(match);
          }
        }
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load the latest news from the live feed.';
      setFeedError(message);
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  // Load live news/jobs from Firebase RTDB /quicknews.json along with scores & drafts.
  useEffect(() => {
    isMountedRef.current = true;
    loadFeed(true);

    Promise.allSettled([fetchLiveScores(), fetchDrafts()]).then(([scoreResult, draftResult]) => {
      if (!isMountedRef.current) return;
      if (scoreResult.status === 'fulfilled') {
        setLiveScores(scoreResult.value.matches);
        setScoresMode(scoreResult.value.mode);
        setScoresUpdatedAt(scoreResult.value.updatedAt);
      }
      if (draftResult.status === 'fulfilled') {
        setDrafts(draftResult.value.drafts);
      }
    });

    return () => {
      isMountedRef.current = false;
    };
  }, [loadFeed]);

  const refreshScores = useCallback(async () => {
    try {
      const result = await fetchLiveScores();
      if (!isMountedRef.current) return;
      setLiveScores(result.matches);
      setScoresMode(result.mode);
      setScoresUpdatedAt(result.updatedAt);
    } catch {
      // Safe fallback handled inside fetchLiveScores.
    }
  }, []);

  // Deduplicated pool across Top News, WB, Tech, and Entertainment for cross-category tabs.
  const allNewsArticles = useMemo(() => {
    const seen = new Set<string>();
    const combined: Article[] = [];
    for (const article of [
      ...topNewsArticles,
      ...wbArticles,
      ...techArticles,
      ...entertainmentArticles,
    ]) {
      const key = article.externalLink || article.id;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(article);
    }
    return combined;
  }, [topNewsArticles, wbArticles, techArticles, entertainmentArticles]);

  // Deduplicated pool across ALL sections (including Global & Jobs) for real-time public search.
  const allSearchableArticles = useMemo(() => {
    const seen = new Set<string>();
    const combined: Article[] = [];
    for (const article of [
      ...topNewsArticles,
      ...wbArticles,
      ...techArticles,
      ...entertainmentArticles,
      ...globalArticles,
      ...jobs.map(jobToArticle),
    ]) {
      const key = article.externalLink || article.id;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(article);
    }
    return combined;
  }, [topNewsArticles, wbArticles, techArticles, entertainmentArticles, globalArticles, jobs]);

  // Filter stories by active category, WB sub-region, and cross-category real-time search query.
  const { articles: filteredArticles, isCategoryFallback } = useMemo(() => {
    if (activeCategory === 'Jobs') {
      return { articles: [] as Article[], isCategoryFallback: false };
    }
    const query = searchQuery.trim().toLowerCase();

    if (query) {
      const matched = allSearchableArticles.filter((article) => {
        const sourceHost = getSourceHost(article.externalLink) ?? '';
        return (
          article.headline.toLowerCase().includes(query) ||
          article.summary.toLowerCase().includes(query) ||
          article.category.toLowerCase().includes(query) ||
          (article.displayCategory ?? '').toLowerCase().includes(query) ||
          (article.isJob &&
            query.length >= 2 &&
            ['job', 'jobs', 'recruitment', 'sarkari', 'vacancy', 'vacancies'].some((k) =>
              k.includes(query)
            )) ||
          article.author.toLowerCase().includes(query) ||
          sourceHost.toLowerCase().includes(query) ||
          article.location.toLowerCase().includes(query) ||
          (article.region ?? '').toLowerCase().includes(query)
        );
      });
      return { articles: assignVariedImages(matched), isCategoryFallback: false };
    }

    if (activeCategory === 'Top News') {
      return { articles: assignVariedImages(topNewsArticles), isCategoryFallback: false };
    }
    if (activeCategory === 'WB') {
      return {
        articles: assignVariedImages(
          wbArticles.filter((article) => matchesWbRegion(article, wbRegion))
        ),
        isCategoryFallback: false,
      };
    }
    if (activeCategory === 'Global') {
      return { articles: assignVariedImages(globalArticles), isCategoryFallback: false };
    }

    const dedupeByKey = (list: Article[]) => {
      const seen = new Set<string>();
      const out: Article[] = [];
      for (const item of list) {
        const key = item.externalLink || item.id;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out;
    };

    const target = activeCategory.toLowerCase();
    const dedicatedPool =
      activeCategory === 'Tech'
        ? techArticles
        : activeCategory === 'Entertainment'
          ? entertainmentArticles
          : [];

    const searchPool = dedupeByKey([
      ...dedicatedPool,
      ...allNewsArticles,
      ...(activeCategory === 'Tech' ||
      activeCategory === 'Entertainment' ||
      activeCategory === 'Business' ||
      activeCategory === 'Sports'
        ? globalArticles
        : []),
    ]);

    const directMatches = searchPool.filter((article) => {
      const display = (article.displayCategory ?? '').toLowerCase();
      return article.category === activeCategory || display.includes(target);
    });

    if (directMatches.length > 0) {
      return { articles: assignVariedImages(directMatches), isCategoryFallback: false };
    }

    // Graceful non-empty fallback when a category has no tagged items in the current sync.
    const fallbackPool = dedupeByKey([...topNewsArticles, ...globalArticles, ...wbArticles]).slice(
      0,
      6
    );
    return {
      articles: assignVariedImages(fallbackPool),
      isCategoryFallback: fallbackPool.length > 0,
    };
  }, [
    topNewsArticles,
    wbArticles,
    globalArticles,
    techArticles,
    entertainmentArticles,
    allNewsArticles,
    allSearchableArticles,
    activeCategory,
    wbRegion,
    searchQuery,
  ]);

  // Hero story displays on Top News, WB, and Global when not searching.
  const showHero =
    !searchQuery.trim() &&
    (activeCategory === 'Top News' || activeCategory === 'WB' || activeCategory === 'Global');

  const heroArticle = useMemo(() => {
    if (!showHero || filteredArticles.length === 0) return null;
    return filteredArticles[0];
  }, [showHero, filteredArticles]);

  const gridArticles = useMemo(() => {
    if (!heroArticle) return filteredArticles;
    return filteredArticles.filter((a) => a.id !== heroArticle.id);
  }, [filteredArticles, heroArticle]);

  const mostReadArticles = useMemo(() => {
    return topNewsArticles.length > 0 ? topNewsArticles.slice(0, 5) : wbArticles.slice(0, 5);
  }, [topNewsArticles, wbArticles]);

  const relatedArticles = useMemo(() => {
    if (!selectedArticle) return [];
    const pool =
      selectedArticle.category === 'Global' ? globalArticles : allNewsArticles;
    const sameCategory = pool.filter(
      (a) => a.id !== selectedArticle.id && a.category === selectedArticle.category
    );
    const others = pool.filter(
      (a) => a.id !== selectedArticle.id && a.category !== selectedArticle.category
    );
    return [...sameCategory, ...others].slice(0, 2);
  }, [allNewsArticles, globalArticles, selectedArticle]);

  const updatedLabel = useMemo(
    () => (feedUpdatedAt ? formatPubDate(feedUpdatedAt) : ''),
    [feedUpdatedAt]
  );

  const handleSelectCategory = (category: NewsCategory) => {
    setActiveCategory(category);
    if (category === 'WB') {
      setWbRegion('All WB');
    }
  };

  const handleDraftPublished = (publishedArticle: Article, draftId: string) => {
    if (publishedArticle.category === 'Global') {
      setGlobalArticles((prev) => [
        publishedArticle,
        ...prev.filter((a) => a.id !== publishedArticle.id),
      ]);
    } else {
      if (publishedArticle.category === 'WB') {
        setWbArticles((prev) => [
          publishedArticle,
          ...prev.filter((a) => a.id !== publishedArticle.id),
        ]);
      }
      setTopNewsArticles((prev) => [
        publishedArticle,
        ...prev.filter((a) => a.id !== publishedArticle.id),
      ]);
    }
    setDrafts((prev) => prev.filter((d) => d.id !== draftId));
  };

  const handleOpenArticle = useCallback((article: Article) => {
    setSelectedArticle(article);
    // Increment view count exclusively on an explicit user click/open (deduplicated per session).
    void recordArticleView(article.id);
  }, []);

  const handleSelectJob = useCallback(
    (job: JobListing) => {
      handleOpenArticle(jobToArticle(job));
    },
    [handleOpenArticle]
  );

  const renderSidebarHeadline = (story: Article, idx: number, compact = false) => {
    const label = story.displayCategory ?? story.category;
    const dateLabel = formatPubDate(story.publishedAt);
    return (
      <button
        type="button"
        onClick={() => handleOpenArticle(story)}
        className="group flex items-start gap-3 text-left w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
      >
        <span
          className={`font-serif font-bold text-[#dc2626] dark:text-[#fb923c] tabular-nums shrink-0 leading-snug ${
            compact ? 'text-base w-4' : 'text-lg w-5'
          }`}
        >
          {idx + 1}
        </span>
        <div className="min-w-0">
          <p
            className={`font-serif font-bold leading-snug text-[#141413] dark:text-[#f2f1ed] group-hover:text-[#dc2626] dark:group-hover:text-[#fb923c] transition-colors line-clamp-2 ${
              compact ? 'text-[14px]' : 'text-[14.5px]'
            }`}
          >
            {story.headline}
          </p>
          <p className="mt-1 text-[11px] text-[#696660] dark:text-[#98958d]">
            {label}
            {dateLabel ? ` · ${dateLabel}` : ''}
          </p>
        </div>
      </button>
    );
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

      {/* Sleek Compact Cricket Scores Horizontal Ticker */}
      {!isLoading && liveScores.length > 0 && activeCategory !== 'Sports' && (
        <div translate="no" className="notranslate">
          <CricketScoreTicker
            matches={liveScores}
            variant="ticker"
            mode={scoresMode}
            updatedAt={scoresUpdatedAt}
            onOpenSports={() => {
              handleSelectCategory('Sports');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      )}

      {/* Top Leaderboard Ad Slot (stays collapsed to 0px unless a real ad fills) */}
      <AdSlot variant="leaderboard" slotId="top-leaderboard-banner" />

      {/* Main Newsroom Layout (kept untranslated so Reader language switcher translates only the open article) */}
      <main
        translate="no"
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-7 sm:pt-4 sm:pb-8 notranslate"
      >
        {isLoading ? (
          <div className="space-y-8 animate-pulse" aria-label="Loading live newsroom">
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
        ) : feedError ? (
          <section
            role="alert"
            className="max-w-2xl mx-auto my-12 bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-8 sm:p-10 text-center"
          >
            <AlertCircle className="w-10 h-10 text-[#dc2626] dark:text-[#fb923c] mx-auto mb-4" />
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#141413] dark:text-[#f5f4f0]">
              Unable to load live headlines
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4f4d47] dark:text-[#bdbab2]">
              {feedError}
            </p>
            <p className="mt-1.5 text-xs text-[#696660] dark:text-[#98958d]">
              Please check your connection or try refreshing the feed.
            </p>
            <button
              type="button"
              onClick={() => loadFeed(false)}
              disabled={isRefreshing}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white bg-gradient-to-r from-[#dc2626] to-[#ea580c] hover:from-[#b91c1c] hover:to-[#c2410c] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Retrying…' : 'Retry'}</span>
            </button>
          </section>
        ) : activeCategory === 'Jobs' ? (
          /* Dedicated Jobs & Recruitment Board + Desktop Sticky Sidebar */
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-9">
            <div className="xl:col-span-9 min-w-0">
              <JobsBoard
                jobs={jobs}
                statsMap={newsStats}
                searchQuery={searchQuery}
                onClearGlobalSearch={() => setSearchQuery('')}
                onSelectJob={handleSelectJob}
                onRefresh={() => loadFeed(false)}
                isRefreshing={isRefreshing}
              />
            </div>

            <aside className="xl:col-span-3 space-y-8">
              <div className="xl:sticky xl:top-40 space-y-8">
                {mostReadArticles.length > 0 && (
                  <section aria-label="Latest headlines">
                    <h2 className="font-serif text-lg font-bold pb-2.5 mb-4 border-b-2 border-[#141413] dark:border-[#f2f1ed] text-[#141413] dark:text-[#f5f4f0]">
                      Top Headlines
                    </h2>
                    <ol className="divide-y divide-[#e4e1d9] dark:divide-[#2a2925]">
                      {mostReadArticles.slice(0, 4).map((story, idx) => (
                        <li key={story.id} className="py-3 first:pt-1">
                          {renderSidebarHeadline(story, idx, true)}
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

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
            {activeCategory === 'WB' && !searchQuery.trim() && (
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

                  <button
                    type="button"
                    onClick={() => loadFeed(false)}
                    disabled={isRefreshing}
                    className="inline-flex items-center gap-1.5 self-start md:self-auto px-3 py-1.5 text-[11px] font-semibold text-[#3f3d38] dark:text-[#d2cfc7] bg-[#f6f5f1] dark:bg-[#1c1b18] border border-[#ddd9ce] dark:border-[#32302b] hover:border-[#dc2626] dark:hover:border-[#fb923c] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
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

            {/* Dedicated Global / World Desk Header */}
            {activeCategory === 'Global' && !searchQuery.trim() && (
              <section
                aria-label="Global desk header"
                className="bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-5 sm:p-6 mb-7"
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="inline-flex items-center rounded-sm bg-[#1e3a5f] dark:bg-[#1d3557] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Global Desk
                      </span>
                      <span className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e]">
                        World Affairs · Geopolitics · Diplomacy · Global Economy
                      </span>
                    </div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#141413] dark:text-[#f5f4f0]">
                      International Reports &amp; World Headlines
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => loadFeed(false)}
                    disabled={isRefreshing}
                    className="inline-flex items-center gap-1.5 self-start md:self-auto px-3 py-1.5 text-[11px] font-semibold text-[#3f3d38] dark:text-[#d2cfc7] bg-[#f6f5f1] dark:bg-[#1c1b18] border border-[#ddd9ce] dark:border-[#32302b] hover:border-[#dc2626] dark:hover:border-[#fb923c] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </section>
            )}

            {/* Featured Hero Story */}
            {heroArticle && (
              <section aria-label="Featured story" className="mb-6">
                <HeroStory
                  article={heroArticle}
                  viewsCount={getArticleStats(heroArticle.id)?.views ?? 0}
                  likesCount={getArticleStats(heroArticle.id)?.likes ?? 0}
                  commentsCount={getArticleStats(heroArticle.id)?.commentsCount ?? 0}
                  badgeText={
                    activeCategory === 'Top News'
                      ? "Today's Top Stories"
                      : activeCategory === 'WB'
                        ? 'West Bengal Lead'
                        : activeCategory === 'Global'
                          ? 'World & Global Lead'
                          : undefined
                  }
                  onSelect={handleOpenArticle}
                  speakingId={speakingId}
                  isSpeechSupported={isSpeechSupported}
                  onToggleSpeak={toggleSpeak}
                  onOpenShareModal={setShareTarget}
                />
              </section>
            )}

            {/* Main 3-Column Grid + Desktop Sticky Sidebar */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-9">
              <section aria-label="Latest news" className="xl:col-span-9 min-w-0">
                {/* Expanded Cricket & IPL Match Center inside Sports tab */}
                {activeCategory === 'Sports' && liveScores.length > 0 && (
                  <CricketScoreTicker
                    matches={liveScores}
                    variant="board"
                    mode={scoresMode}
                    updatedAt={scoresUpdatedAt}
                    onRefresh={() => {
                      refreshScores();
                      loadFeed(false);
                    }}
                    isRefreshing={isRefreshing}
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-6 border-b-2 border-[#141413] dark:border-[#f2f1ed]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141413] dark:text-[#f5f4f0]">
                      {searchQuery.trim()
                        ? `Search Results for “${searchQuery.trim()}”`
                        : activeCategory === 'Top News'
                          ? "Today's Top Stories"
                          : activeCategory === 'WB'
                            ? wbRegion === 'All WB'
                              ? 'More From West Bengal'
                              : `${wbRegion} Updates`
                            : activeCategory === 'Global'
                              ? heroArticle
                                ? 'More World Headlines'
                                : 'Global Headlines'
                              : activeCategory}
                    </h2>
                    {activeCategory === 'Top News' && !searchQuery.trim() && (
                      <span className="inline-flex items-center rounded-sm bg-[#fee2e2] dark:bg-[#3f1616] border border-[#fecaca] dark:border-[#7f1d1d] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#b91c1c] dark:text-[#fca5a5]">
                        India &amp; WB · Latest First
                      </span>
                    )}
                    {activeCategory === 'Global' && !searchQuery.trim() && (
                      <span className="inline-flex items-center rounded-sm bg-[#e0eaf5] dark:bg-[#162638] border border-[#bfd2e8] dark:border-[#2a4563] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1e3a5f] dark:text-[#93c5fd]">
                        World Desk · Latest First
                      </span>
                    )}
                    {isCategoryFallback && !searchQuery.trim() && (
                      <span className="inline-flex items-center rounded-sm bg-[#fef3c7] dark:bg-[#451a03]/60 border border-[#fde68a] dark:border-[#78350f] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#92400e] dark:text-[#fcd34d]">
                        Latest Related Headlines
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs font-medium text-[#5a5853] dark:text-[#a8a59e]">
                    {updatedLabel &&
                      (activeCategory === 'Top News' || activeCategory === 'Global') && (
                        <span className="tabular-nums hidden sm:inline">
                          Updated {updatedLabel}
                        </span>
                      )}
                    <span className="tabular-nums whitespace-nowrap">
                      {filteredArticles.length}{' '}
                      {filteredArticles.length === 1 ? 'story' : 'stories'}
                    </span>
                    <button
                      type="button"
                      onClick={() => loadFeed(false)}
                      disabled={isRefreshing}
                      title="Refresh live feed"
                      aria-label="Refresh live feed"
                      className="p-1 text-[#5a5853] hover:text-[#dc2626] dark:text-[#a8a59e] dark:hover:text-[#fb923c] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                {filteredArticles.length === 0 ? (
                  <div className="py-16 px-6 text-center bg-white dark:bg-[#141412] border border-dashed border-[#d5d1c6] dark:border-[#32302b]">
                    <p className="font-serif text-xl text-[#141413] dark:text-[#f2f1ed]">
                      {searchQuery.trim()
                        ? 'No stories matched your search.'
                        : activeCategory === 'Top News'
                          ? 'No live stories available right now.'
                          : activeCategory === 'WB' && wbRegion === 'All WB'
                            ? 'No West Bengal updates available right now.'
                            : activeCategory === 'Global'
                              ? 'No global headlines available right now.'
                              : `No live ${activeCategory} stories in the current feed.`}
                    </p>
                    <p className="mt-2 text-sm text-[#5a5853] dark:text-[#a8a59e]">
                      {searchQuery.trim() || wbRegion !== 'All WB'
                        ? 'Try another keyword or reset your filters.'
                        : activeCategory === 'Global'
                          ? 'World headlines will appear after the next feed sync, or switch back to Top News.'
                          : 'Refresh to check for the latest updates or browse Top News.'}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      {(searchQuery.trim() ||
                        activeCategory !== 'Top News' ||
                        wbRegion !== 'All WB') && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCategory('Top News');
                            setWbRegion('All WB');
                            setSearchQuery('');
                          }}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#dc2626] hover:bg-[#b91c1c] transition-colors cursor-pointer"
                        >
                          {activeCategory === 'Top News' ? 'Reset Filters' : 'View Top News'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => loadFeed(false)}
                        disabled={isRefreshing}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#141413] dark:text-[#f5f4f0] bg-[#f4f2ec] dark:bg-[#1f1e1b] border border-[#ddd9ce] dark:border-[#34322d] hover:border-[#dc2626] dark:hover:border-[#fb923c] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                        <span>Refresh Feed</span>
                      </button>
                    </div>
                  </div>
                ) : gridArticles.length === 0 ? (
                  <p className="text-sm text-[#5a5853] dark:text-[#a8a59e] py-4">
                    More headlines will appear here as the live feed updates.
                  </p>
                ) : (
                  <div className="space-y-4 sm:space-y-5">
                    {(() => {
                      const feedImageUrls = filteredArticles
                        .map((a) => a.imageUrl)
                        .filter((u): u is string => Boolean(u));

                      return gridArticles.map((article, idx) => {
                        // Google Discover-style rhythm: 1 large hero-image card followed by 2 compact thumbnail-right cards.
                        // When HeroStory sits above (Top News / WB / Global), lead the grid with 2 compact cards first
                        // so the full page reads continuously as: Large -> Compact -> Compact -> Large -> Compact -> Compact.
                        const layout = heroArticle
                          ? idx % 3 === 2
                            ? 'feature'
                            : 'compact'
                          : idx % 3 === 0
                            ? 'feature'
                            : 'compact';

                        const cardStats = getArticleStats(article.id);
                        return (
                          <ArticleCard
                            key={article.id}
                            article={article}
                            layout={layout}
                            viewsCount={cardStats?.views ?? 0}
                            likesCount={cardStats?.likes ?? 0}
                            commentsCount={cardStats?.commentsCount ?? 0}
                            excludeFallbackUrls={feedImageUrls}
                            onSelect={handleOpenArticle}
                            speakingId={speakingId}
                            isSpeechSupported={isSpeechSupported}
                            onToggleSpeak={toggleSpeak}
                            onOpenShareModal={setShareTarget}
                          />
                        );
                      });
                    })()}
                  </div>
                )}
              </section>

              {/* Desktop Sticky Sidebar: Most Read + Quick Jobs Promo + AdSense Rectangle */}
              <aside className="xl:col-span-3 space-y-8">
                <div className="xl:sticky xl:top-40 space-y-7">
                  {mostReadArticles.length > 0 && (
                    <section aria-label="Most read">
                      <h2 className="font-serif text-lg font-bold pb-2.5 mb-4 border-b-2 border-[#141413] dark:border-[#f2f1ed] text-[#141413] dark:text-[#f5f4f0]">
                        Most Read
                      </h2>
                      <ol className="divide-y divide-[#e4e1d9] dark:divide-[#2a2925]">
                        {mostReadArticles.map((story, idx) => (
                          <li key={story.id} className="py-3 first:pt-1">
                            {renderSidebarHeadline(story, idx)}
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {/* Compact Latest Jobs Cross-Link */}
                  <section className="bg-white dark:bg-[#141412] border border-[#e4e1d9] dark:border-[#292824] p-4">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#dc2626] dark:text-[#fb923c]">
                        Jobs Board
                      </span>
                      <span className="text-[11px] text-[#696660] dark:text-[#98958d] tabular-nums">
                        {jobs.length} {jobs.length === 1 ? 'update' : 'updates'}
                      </span>
                    </div>
                    <p className="font-serif text-[15px] font-bold leading-snug text-[#141413] dark:text-[#f5f4f0]">
                      Live Government &amp; Recruitment Updates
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

      <div translate="no" className="notranslate">
        <Footer
          onSelectCategory={handleSelectCategory}
          onOpenLegal={(page) => setActiveLegalPage(page)}
          onOpenAdmin={() => setIsAdminOpen(true)}
          draftCount={drafts.length}
        />
      </div>

      {/* Full Article In-App Reader Modal (preserves feed scroll position on close) */}
      {selectedArticle && (
        <ArticleReader
          article={selectedArticle}
          relatedArticles={relatedArticles}
          initialStats={getArticleStats(selectedArticle.id)}
          language={language}
          onChangeLanguage={handleChangeLanguage}
          onClose={() => setSelectedArticle(null)}
          onSelectArticle={handleOpenArticle}
          speakingId={speakingId}
          isSpeechSupported={isSpeechSupported}
          onToggleSpeak={toggleSpeak}
          onOpenShareModal={setShareTarget}
        />
      )}

      {/* Fallback Share Modal (when Web Share API is unavailable) */}
      <ShareModal target={shareTarget} onClose={() => setShareTarget(null)} />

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
