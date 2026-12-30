/**
 * Firebase Realtime Database (RTDB) helper module for QuickNews IN.
 *
 * Designed for zero-bloat Vercel deployment using standard Firebase REST API
 * endpoints under `/articles`, `/jobs`, `/live_scores`, and `/drafts`.
 *
 * Environment Variables (set in Vercel Project Settings or `.env`):
 *   - VITE_FIREBASE_DATABASE_URL: e.g. https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app
 *   - VITE_FIREBASE_AUTH_TOKEN:   (optional) short-lived admin auth token for write endpoints
 *
 * When `VITE_FIREBASE_DATABASE_URL` is not configured, every helper degrades
 * gracefully to realistic Indian/WB sample news, live cricket scores, active job listings,
 * and localStorage so the newsroom frontend and Admin Draft Preview remain fully interactive.
 */

import { INITIAL_DRAFTS, SAMPLE_ARTICLES } from '../data/sampleArticles';
import { SAMPLE_JOBS } from '../data/sampleJobs';
import { SAMPLE_SCORES } from '../data/sampleScores';
import {
  Article,
  ArticleCategory,
  CricketMatch,
  DraftArticle,
  GraphicVariant,
  JobCategory,
  JobListing,
  QuickNewsFeedItem,
  QuickNewsPayload,
  WBRegionFilter,
} from '../types/news';
import { getCategoryFallbackImage } from './categoryFallbackImages';

export const QUICKNEWS_FEED_URL =
  'https://quicknews-in-default-rtdb.asia-southeast1.firebasedatabase.app/quicknews.json';

const LOCAL_PUBLISHED_KEY = 'bharat-pulse-published-articles-v1';
const LOCAL_DRAFTS_KEY = 'bharat-pulse-drafts-v1';

const rawDbUrl = (import.meta.env.VITE_FIREBASE_DATABASE_URL ?? '').trim();
const authToken = (import.meta.env.VITE_FIREBASE_AUTH_TOKEN ?? '').trim();

const normalizeBaseUrl = (url: string): string => url.replace(/\/+$/, '');

export function isFirebaseConfigured(): boolean {
  return Boolean(rawDbUrl && rawDbUrl.startsWith('https://') && !rawDbUrl.includes('YOUR_PROJECT_ID'));
}

export function getFirebaseDatabaseUrl(): string {
  return isFirebaseConfigured() ? normalizeBaseUrl(rawDbUrl) : '';
}

function buildRtdbUrl(path: string): string {
  const base = getFirebaseDatabaseUrl();
  const cleanPath = path.replace(/^\/+/, '');
  const query = authToken ? `?auth=${encodeURIComponent(authToken)}` : '';
  return `${base}/${cleanPath}.json${query}`;
}

function sortByNewest<T extends { publishedAt?: string; generatedAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const timeA = new Date(a.publishedAt ?? a.generatedAt ?? 0).getTime();
    const timeB = new Date(b.publishedAt ?? b.generatedAt ?? 0).getTime();
    return timeB - timeA;
  });
}

function readLocalPublished(): Article[] {
  try {
    const raw = localStorage.getItem(LOCAL_PUBLISHED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Article[]) : [];
  } catch {
    return [];
  }
}

function saveLocalPublished(articles: Article[]): void {
  try {
    localStorage.setItem(LOCAL_PUBLISHED_KEY, JSON.stringify(articles));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

function readLocalDrafts(): DraftArticle[] | null {
  try {
    const raw = localStorage.getItem(LOCAL_DRAFTS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DraftArticle[]) : null;
  } catch {
    return null;
  }
}

function saveLocalDrafts(drafts: DraftArticle[]): void {
  try {
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Ignore storage quota errors.
  }
}

export function sanitizeHttpUrl(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function sanitizeImageUrl(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/images/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return trimmed;
  }
  return sanitizeHttpUrl(trimmed);
}

export function getSourceHost(url?: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return null;
  }
}

function getQuickNewsFeedEndpoint(): string {
  if (isFirebaseConfigured()) {
    return buildRtdbUrl('quicknews');
  }
  return QUICKNEWS_FEED_URL;
}

function toFeedItemList(raw: unknown): QuickNewsFeedItem[] {
  if (!raw) return [];
  const entries = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  return entries.filter((item): item is QuickNewsFeedItem => {
    if (!item || typeof item !== 'object') return false;
    const candidate = item as QuickNewsFeedItem;
    return typeof candidate.headline === 'string' && candidate.headline.trim().length > 0;
  });
}

function createSlug(text: string, fallback: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 72);
  return slug || fallback;
}

function mapArticleCategory(rawCategory: string | undefined, section: 'topNews' | 'wb'): ArticleCategory {
  if (section === 'wb') return 'WB';
  const normalized = (rawCategory ?? '').trim().toLowerCase();
  if (normalized.includes('wb') || normalized.includes('west bengal') || normalized.includes('kolkata') || normalized.includes('bengal')) {
    return 'WB';
  }
  if (normalized.includes('politic') || normalized.includes('election') || normalized.includes('parliament')) {
    return 'Politics';
  }
  if (normalized.includes('tech') || normalized.includes('ai') || normalized.includes('gadget') || normalized.includes('cyber')) {
    return 'Tech';
  }
  if (normalized.includes('sport') || normalized.includes('cricket') || normalized.includes('ipl') || normalized.includes('football')) {
    return 'Sports';
  }
  if (normalized.includes('business') || normalized.includes('econom') || normalized.includes('market') || normalized.includes('finance')) {
    return 'Business';
  }
  if (normalized.includes('entertain') || normalized.includes('bollywood') || normalized.includes('cinema') || normalized.includes('movie')) {
    return 'Entertainment';
  }
  return 'India';
}

function mapGraphicVariant(category: ArticleCategory): GraphicVariant {
  switch (category) {
    case 'Tech':
      return 'digital';
    case 'Sports':
      return 'athletics';
    case 'Business':
      return 'economy';
    case 'Entertainment':
      return 'culture';
    case 'WB':
    case 'India':
    case 'Politics':
    default:
      return 'policy';
  }
}

function inferWbRegion(headline: string, summary: string): Exclude<WBRegionFilter, 'All WB'> | undefined {
  const text = `${headline} ${summary}`.toLowerCase();
  if (text.includes('malda')) return 'Malda';
  if (text.includes('siliguri') || text.includes('darjeeling') || text.includes('jalpaiguri') || text.includes('north bengal') || text.includes('cooch behar')) {
    return 'North Bengal';
  }
  if (text.includes('kolkata') || text.includes('howrah') || text.includes('salt lake') || text.includes('jadavpur')) {
    return 'Kolkata';
  }
  if (text.includes('power') || text.includes('wbsedcl') || text.includes('electric') || text.includes('water') || text.includes('metro') || text.includes('civic') || text.includes('traffic')) {
    return 'Civic & Power';
  }
  return undefined;
}

function mapJobCategory(rawCategory: string | undefined, headline: string, summary: string): JobCategory {
  const text = `${rawCategory ?? ''} ${headline} ${summary}`.toLowerCase();
  if (text.includes('private') || text.includes('corporate') || text.includes('it job') || text.includes('software')) {
    return 'Private';
  }
  if (text.includes('field') || text.includes('operator') || text.includes('lineman') || text.includes('technician') || text.includes('driver') || text.includes('ops')) {
    return 'Field & Ops';
  }
  return 'Govt/PSU';
}

function sortItemsByDate<T extends { publishedAt?: string; postedAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const rawA = a.publishedAt ?? a.postedAt ?? '';
    const rawB = b.publishedAt ?? b.postedAt ?? '';
    const timeA = Date.parse(rawA);
    const timeB = Date.parse(rawB);
    const validA = Number.isNaN(timeA) ? 0 : timeA;
    const validB = Number.isNaN(timeB) ? 0 : timeB;
    return validB - validA;
  });
}

function normalizeFeedArticle(
  item: QuickNewsFeedItem,
  index: number,
  section: 'topNews' | 'wb'
): Article {
  const headline = item.headline.trim();
  const summary = (item.shortSummary ?? '').trim();
  const category = mapArticleCategory(item.category, section);
  const rawCategory = (item.category ?? '').trim();
  const displayCategory = rawCategory || (section === 'wb' ? 'WB' : 'Top News');
  const externalLink = sanitizeHttpUrl(item.link);
  const id = (item.id ?? '').trim() || `${section}-${index}`;
  const publishedAt = (item.pubDate ?? '').trim();
  const wbRegion = section === 'wb' || category === 'WB' ? inferWbRegion(headline, summary) : undefined;
  const imageUrl =
    sanitizeImageUrl(item.imageUrl) ??
    getCategoryFallbackImage(category, wbRegion, `${displayCategory} ${headline} ${summary}`);

  return {
    id,
    slug: createSlug(headline, id),
    headline,
    summary,
    category,
    displayCategory,
    externalLink,
    author: getSourceHost(externalLink) ?? 'QuickNews IN Desk',
    location: wbRegion ?? (section === 'wb' ? 'West Bengal' : 'India'),
    publishedAt,
    readingTimeMinutes: 0,
    imageUrl,
    graphicVariant: mapGraphicVariant(category),
    graphicLabel: displayCategory,
    highlights: [],
    body: summary ? [summary] : [],
    featured: index === 0,
    isTopStory: section === 'topNews',
    region: wbRegion,
    source: 'firebase',
  };
}

function normalizeFeedJob(item: QuickNewsFeedItem, index: number): JobListing {
  const title = item.headline.trim();
  const summary = (item.shortSummary ?? '').trim();
  const rawCategory = (item.category ?? '').trim();
  const applyUrl = sanitizeHttpUrl(item.link) ?? '';
  const id = (item.id ?? '').trim() || `job-${index}`;
  const imageUrl =
    sanitizeImageUrl(item.imageUrl) ??
    getCategoryFallbackImage('Jobs', undefined, `${rawCategory} ${title} ${summary}`);

  return {
    id,
    title,
    category: mapJobCategory(rawCategory, title, summary),
    rawCategory: rawCategory || 'Government Jobs',
    postedAt: (item.pubDate ?? '').trim(),
    applyUrl,
    summary,
    imageUrl,
    source: 'firebase',
  };
}

export interface FetchQuickNewsResult {
  topNews: Article[];
  wb: Article[];
  jobs: JobListing[];
  updatedAt: string | null;
}

/**
 * Fetches live Top News, West Bengal news, and Jobs directly from Firebase RTDB `/quicknews.json`.
 * Does NOT fall back to dummy/mock data on error so the UI can show honest loading/error/empty states.
 */
export async function fetchQuickNewsFeed(): Promise<FetchQuickNewsResult> {
  const response = await fetch(getQuickNewsFeedEndpoint(), {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Unable to reach live news feed (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as QuickNewsPayload | null;
  if (!payload || typeof payload !== 'object') {
    return {
      topNews: [],
      wb: [],
      jobs: [],
      updatedAt: null,
    };
  }

  const topNews = sortItemsByDate(
    toFeedItemList(payload.topNews).map((item, idx) => normalizeFeedArticle(item, idx, 'topNews'))
  );
  const wb = sortItemsByDate(
    toFeedItemList(payload.wb).map((item, idx) => normalizeFeedArticle(item, idx, 'wb'))
  );
  const jobs = sortItemsByDate(
    toFeedItemList(payload.jobs).map((item, idx) => normalizeFeedJob(item, idx))
  );
  const updatedAt = typeof payload.updatedAt === 'string' && payload.updatedAt.trim()
    ? payload.updatedAt.trim()
    : null;

  return { topNews, wb, jobs, updatedAt };
}

export interface FetchArticlesResult {
  articles: Article[];
  mode: 'firebase' | 'fallback';
}

/**
 * Fetches published articles from Firebase Realtime Database `/articles`.
 * Falls back cleanly to local published drafts + realistic sample Indian news.
 */
export async function fetchArticles(): Promise<FetchArticlesResult> {
  if (isFirebaseConfigured()) {
    try {
      const response = await fetch(buildRtdbUrl('articles'), {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`Firebase RTDB responded with HTTP ${response.status}`);
      }

      const data = (await response.json()) as Record<string, Article> | null;
      if (data && typeof data === 'object') {
        const list = Object.entries(data)
          .filter(([, value]) => value && typeof value === 'object' && value.headline)
          .map(([key, value]) => ({
            ...value,
            id: value.id || key,
            highlights: Array.isArray(value.highlights) ? value.highlights : [],
            body: Array.isArray(value.body) ? value.body : [],
            source: 'firebase' as const,
          }));

        if (list.length > 0) {
          return { articles: sortByNewest(list), mode: 'firebase' };
        }
      }
    } catch (err) {
      console.warn('[QuickNews IN] Falling back to sample articles:', err);
    }
  }

  const locallyPublished = readLocalPublished();
  const merged = sortByNewest([...locallyPublished, ...SAMPLE_ARTICLES]);
  // Ensure the top headline has featured priority only when not explicitly overridden.
  const hasFeatured = merged.some((a) => a.featured);
  if (!hasFeatured && merged.length > 0) {
    merged[0] = { ...merged[0], featured: true };
  }
  return { articles: merged, mode: 'fallback' };
}

/**
 * Fetches AI-generated draft stories queued for review under `/drafts`.
 */
export async function fetchDrafts(): Promise<{ drafts: DraftArticle[]; mode: 'firebase' | 'fallback' }> {
  if (isFirebaseConfigured()) {
    try {
      const response = await fetch(buildRtdbUrl('drafts'), {
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const data = (await response.json()) as Record<string, DraftArticle> | null;
        if (data && typeof data === 'object') {
          const list = Object.entries(data)
            .filter(([, v]) => v && typeof v === 'object' && v.headline && v.status !== 'published')
            .map(([key, v]) => ({ ...v, id: v.id || key }));
          if (list.length > 0) {
            return { drafts: sortByNewest(list), mode: 'firebase' };
          }
        }
      }
    } catch (err) {
      console.warn('[QuickNews IN] Using local sample drafts:', err);
    }
  }

  const stored = readLocalDrafts();
  const drafts = stored ?? INITIAL_DRAFTS;
  return { drafts: drafts.filter((d) => d.status !== 'published'), mode: 'fallback' };
}

export interface FetchJobsResult {
  jobs: JobListing[];
  mode: 'firebase' | 'fallback';
}

/**
 * Fetches active job openings from Firebase Realtime Database `/jobs`.
 * Falls back cleanly to curated Govt/PSU, Field & Ops, and Private sample listings.
 */
export async function fetchJobs(): Promise<FetchJobsResult> {
  if (isFirebaseConfigured()) {
    try {
      const response = await fetch(buildRtdbUrl('jobs'), {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`Firebase RTDB /jobs responded with HTTP ${response.status}`);
      }
      const data = (await response.json()) as Record<string, JobListing> | null;
      if (data && typeof data === 'object') {
        const list = Object.entries(data)
          .filter(([, value]) => value && typeof value === 'object' && value.title && value.applyUrl)
          .map(([key, value]) => ({
            ...value,
            id: value.id || key,
            source: 'firebase' as const,
          }))
          .sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime());

        if (list.length > 0) {
          return { jobs: list, mode: 'firebase' };
        }
      }
    } catch (err) {
      console.warn('[QuickNews IN] Falling back to sample jobs:', err);
    }
  }

  return {
    jobs: [...SAMPLE_JOBS].sort(
      (a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime()
    ),
    mode: 'fallback',
  };
}

export interface FetchLiveScoresResult {
  matches: CricketMatch[];
  mode: 'firebase' | 'fallback';
}

const STATUS_PRIORITY: Record<CricketMatch['status'], number> = {
  LIVE: 0,
  STUMPS: 1,
  RESULT: 2,
  UPCOMING: 3,
};

/**
 * Fetches live cricket & IPL scores from Firebase Realtime Database `/live_scores`.
 * Falls back gracefully to clean sample fixtures during off-season or local previews.
 */
export async function fetchLiveScores(): Promise<FetchLiveScoresResult> {
  if (isFirebaseConfigured()) {
    try {
      const response = await fetch(buildRtdbUrl('live_scores'), {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new Error(`Firebase RTDB /live_scores responded with HTTP ${response.status}`);
      }
      const data = (await response.json()) as Record<string, CricketMatch> | null;
      if (data && typeof data === 'object') {
        const list = Object.entries(data)
          .filter(([, value]) => value && typeof value === 'object' && value.teamA && value.teamB)
          .map(([key, value]) => ({
            ...value,
            id: value.id || key,
            source: 'firebase' as const,
          }))
          .sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]);

        if (list.length > 0) {
          return { matches: list, mode: 'firebase' };
        }
      }
    } catch (err) {
      console.warn('[QuickNews IN] Falling back to sample cricket scores:', err);
    }
  }

  return {
    matches: [...SAMPLE_SCORES].sort(
      (a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
    ),
    mode: 'fallback',
  };
}

/**
 * Publishes an edited draft straight to Firebase Realtime Database `/articles/{id}`
 * and removes it from `/drafts/{id}` when connected. Otherwise persists locally.
 */
export async function publishDraft(
  draft: DraftArticle,
  edits: Pick<Article, 'headline' | 'summary' | 'category' | 'highlights'>,
  allDrafts: DraftArticle[]
): Promise<{ article: Article; syncedToFirebase: boolean; error?: string }> {
  const cleanHeadline = edits.headline.trim();
  const cleanSlug =
    cleanHeadline
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 72) || draft.slug;

  const publishedArticle: Article = {
    id: draft.id.startsWith('draft-') ? `pub-${draft.id.slice(6)}` : `pub-${Date.now()}`,
    slug: cleanSlug,
    headline: cleanHeadline,
    summary: edits.summary.trim() || draft.summary,
    category: edits.category,
    author: draft.author === 'Editorial Automation Desk' ? 'QuickNews IN Desk' : draft.author,
    location: draft.location,
    publishedAt: new Date().toISOString(),
    readingTimeMinutes: draft.readingTimeMinutes,
    imageUrl: draft.imageUrl,
    imageCaption: draft.imageCaption,
    graphicVariant: draft.graphicVariant,
    graphicLabel: draft.graphicLabel?.replace(' · Draft', ''),
    highlights: edits.highlights.map((h) => h.trim()).filter(Boolean),
    body: draft.body,
    featured: false,
    source: isFirebaseConfigured() ? 'firebase' : 'published-draft',
  };

  if (isFirebaseConfigured()) {
    try {
      const putArticle = await fetch(buildRtdbUrl(`articles/${publishedArticle.id}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(publishedArticle),
      });

      if (!putArticle.ok) {
        throw new Error(`Publish rejected (HTTP ${putArticle.status}). Check Firebase rules or auth token.`);
      }

      // Mark draft as published inside /drafts
      await fetch(buildRtdbUrl(`drafts/${draft.id}`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'published' }),
      });

      return { article: publishedArticle, syncedToFirebase: true };
    } catch (err) {
      return {
        article: publishedArticle,
        syncedToFirebase: false,
        error: err instanceof Error ? err.message : 'Unable to reach Firebase Realtime Database.',
      };
    }
  }

  // Fallback local publishing so owner can test the end-to-end editorial flow immediately.
  const currentPublished = readLocalPublished().filter((a) => a.id !== publishedArticle.id);
  saveLocalPublished([publishedArticle, ...currentPublished]);

  const updatedDrafts = allDrafts.map((d) =>
    d.id === draft.id ? { ...d, status: 'published' as const } : d
  );
  saveLocalDrafts(updatedDrafts);

  return { article: publishedArticle, syncedToFirebase: false };
}

/**
 * Formats an ISO timestamp into crisp newsroom relative time (e.g. "24 mins ago", "3 hrs ago").
 */
export function formatRelativeTime(isoString: string): string {
  const timestamp = new Date(isoString).getTime();
  if (Number.isNaN(timestamp)) return 'Recently';
  const diffMins = Math.max(1, Math.floor((Date.now() - timestamp) / 60000));
  if (diffMins < 60) return `${diffMins} min${diffMins === 1 ? '' : 's'} ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs} hr${diffHrs === 1 ? '' : 's'} ago`;
  return new Date(timestamp).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats an RSS or ISO `pubDate` string safely for live newsroom cards.
 * Returns a relative timestamp for stories under 24 hours, IST date for older entries,
 * or the raw text if the date string is non-standard.
 */
export function formatPubDate(dateString?: string): string {
  const trimmed = (dateString ?? '').trim();
  if (!trimmed) return '';
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) return trimmed;

  const diffMs = Date.now() - timestamp;
  if (diffMs >= 0 && diffMs < 24 * 60 * 60 * 1000) {
    return formatRelativeTime(trimmed);
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(timestamp));
}

/**
 * Formats an ISO date string (YYYY-MM-DD) into a crisp Indian editorial date.
 */
export function formatShortDate(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Computes days remaining until a job deadline date.
 */
export function getDaysRemaining(dateString: string): number {
  const end = new Date(`${dateString}T23:59:59+05:30`).getTime();
  if (Number.isNaN(end)) return 999;
  return Math.ceil((end - Date.now()) / (24 * 60 * 60 * 1000));
}

/**
 * Formats current date in Indian Standard Time for the masthead.
 */
export function formatEditionDate(date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}
