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
import { Article, CricketMatch, DraftArticle, JobListing } from '../types/news';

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
