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
  JobPostWiseVacancy,
  JobVacancies,
  QuickNewsFeedItem,
  QuickNewsPayload,
  WBRegionFilter,
} from '../types/news';
import {
  assignVariedImages,
  isGenericFallbackImageUrl,
} from './categoryFallbackImages';
import { cleanNewsSummary, cleanNewsText } from './textClean';

export const DEFAULT_RTDB_BASE_URL =
  'https://quicknews-in-default-rtdb.asia-southeast1.firebasedatabase.app';

export const QUICKNEWS_FEED_URL = `${DEFAULT_RTDB_BASE_URL}/quicknews.json`;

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

const TECH_KEYWORDS_RX = /\b(tech|technology|ai\b|artificial intelligence|isro|space|rocket|satellite|chip|semiconductor|cyber|gadget|smartphone|iphone|android|software|cloud|data centre|data center|drone|robot|quantum|5g|6g|digital|startup|google|apple|microsoft|meta|openai|nvidia|app\b|it sector|telecom|science|laptop|ev\b|electric vehicle)\b/i;
const ENTERTAINMENT_KEYWORDS_RX = /\b(bollywood|tollywood|hollywood|cinema|movie|film|box office|trailer|actor|actress|director|ott|netflix|prime video|music|song|concert|album|celebrity|entertainment|web series|tv show|singer|theatre|drama|award show|filmfare|oscar|shah rukh|salman|ranbir|deepika|alia|srk|prosenjit|dev\b|svf|bengali film)\b/i;
const SPORTS_KEYWORDS_RX = /\b(cricket|ipl|bcci|football|soccer|mohun bagan|east bengal|fifa|olympic|badminton|tennis|hockey|match|stadium|world cup|t20|odi|test match|test series|kohli|rohit sharma|bumrah|dhoni|medal|athlete|sport|wpl|ranji|kabaddi|chess)\b/i;
const BUSINESS_KEYWORDS_RX = /\b(sensex|nifty|stock market|equity|share price|ipo|gdp|inflation|rbi|sebi|economy|economic|rupee|gst|tax|budget|revenue|profit|export|import|tariff|oil price|gold price|crude|crore|billion|investment|banking|finance|business|quarterly|earnings|trade deal)\b/i;
const POLITICS_KEYWORDS_RX = /\b(parliament|lok sabha|rajya sabha|election|poll|voter|bjp|congress|tmc|trinamool|cpi|cpm|aap|assembly|cabinet|minister|modi|mamata|amit shah|rahul gandhi|opposition|bill\b|sir\b|chief minister|prime minister|political|politics)\b/i;

function mapArticleCategory(
  rawCategory: string | undefined,
  section: 'topNews' | 'wb' | 'global' | 'tech' | 'entertainment',
  headline = '',
  summary = ''
): ArticleCategory {
  if (section === 'wb') return 'WB';
  if (section === 'global') return 'Global';
  if (section === 'tech') return 'Tech';
  if (section === 'entertainment') return 'Entertainment';

  const normalized = cleanNewsText(rawCategory).toLowerCase();
  if (normalized.includes('global') || normalized.includes('world') || normalized.includes('internat')) {
    return 'Global';
  }
  if (normalized.includes('wb') || normalized.includes('west bengal') || normalized.includes('kolkata') || normalized.includes('bengal')) {
    return 'WB';
  }
  if (normalized.includes('tech') || normalized.includes('ai') || normalized.includes('gadget') || normalized.includes('cyber') || normalized.includes('sci')) {
    return 'Tech';
  }
  if (normalized.includes('entertain') || normalized.includes('bollywood') || normalized.includes('cinema') || normalized.includes('movie') || normalized.includes('film')) {
    return 'Entertainment';
  }
  if (normalized.includes('sport') || normalized.includes('cricket') || normalized.includes('ipl') || normalized.includes('football')) {
    return 'Sports';
  }
  if (normalized.includes('business') || normalized.includes('econom') || normalized.includes('market') || normalized.includes('finance')) {
    return 'Business';
  }
  if (normalized.includes('politic') || normalized.includes('election') || normalized.includes('parliament')) {
    return 'Politics';
  }

  // Smart keyword inference for generic "Top News" / uncategorized RSS items.
  const combined = `${headline} ${summary}`;
  if (TECH_KEYWORDS_RX.test(combined)) return 'Tech';
  if (ENTERTAINMENT_KEYWORDS_RX.test(combined)) return 'Entertainment';
  if (SPORTS_KEYWORDS_RX.test(combined)) return 'Sports';
  if (BUSINESS_KEYWORDS_RX.test(combined)) return 'Business';
  if (POLITICS_KEYWORDS_RX.test(combined)) return 'Politics';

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
    case 'Global':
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

const INDIA_WB_PRIORITY_TERMS = [
  'india', 'indian', 'bharat', 'west bengal', 'bengal', 'wb', 'kolkata', 'calcutta',
  'malda', 'siliguri', 'howrah', 'darjeeling', 'jalpaiguri', 'asansol', 'durgapur',
  'delhi', 'new delhi', 'mumbai', 'bengaluru', 'bangalore', 'chennai', 'hyderabad',
  'pune', 'ahmedabad', 'jaipur', 'lucknow', 'patna', 'guwahati', 'kerala',
  'maharashtra', 'tamil nadu', 'karnataka', 'odisha', 'assam', 'bihar', 'gujarat',
  'modi', 'parliament', 'lok sabha', 'rajya sabha', 'bjp', 'congress', 'tmc',
  'trinamool', 'mamata', 'amit shah', 'rbi', 'sebi', 'sensex', 'nifty', 'rupee',
  'crore', 'lakh', 'isro', 'upsc', 'ssc', 'wbpsc', 'wbsedcl', 'rrb', 'ibps', 'neet',
  'jee', 'bcci', 'ipl', 'team india', 'mohun bagan', 'east bengal',
  'calcutta high court', 'supreme court of india', 'iit', 'iim', 'aiims',
  'railways', 'vande bharat', 'upi', 'gst', 'aadhaar', 'bollywood', 'tollywood',
  'psu', 'govt', 'government',
];

const FOREIGN_NOISE_REGEXES = [
  /\b(us|u\.s\.|american)\s+(district|state|county|federal|superior)\s+court\b/i,
  /\b(florida|texas|california|ohio|georgia|michigan|arizona|nevada|illinois|pennsylvania|virginia|wisconsin|minnesota|colorado|seattle|chicago|atlanta|miami|dallas|houston|detroit|boston|manhattan|brooklyn)\s+(court|judge|police|sheriff|county|resident|woman|man|couple|teen)\b/i,
  /\b(county\s+jail|mugshot|restraining\s+order|custody\s+battle|alimony|divorce\s+filing|prenup|child\s+support)\b/i,
  /\b(kardashian|jenner|tmz|paparazzi|wardrobe\s+malfunction|reality\s+tv|dating\s+rumou?r|breakup\s+rumou?r|british\s+royal|meghan\s+markle|prince\s+harry|buckingham\s+palace)\b/i,
  /\b(nfl|nba|mlb|nhl|nascar|super\s+bowl|college\s+football|march\s+madness)\b/i,
  /\b(fox\s+news|new\s+york\s+post|page\s+six|people\s+magazine|us\s+weekly|e!\s+news)\b/i,
];

function computeIndiaRelevance(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const term of INDIA_WB_PRIORITY_TERMS) {
    if (lower.includes(term)) score += 1;
  }
  const isNoise = FOREIGN_NOISE_REGEXES.some((rx) => rx.test(lower));
  if (isNoise && score === 0) return -100;
  if (isNoise) score -= 4;
  return score;
}

function filterAndPrioritizeItems<
  T extends { headline?: string; title?: string; summary?: string; publishedAt?: string; postedAt?: string }
>(items: T[], mode: 'india' | 'global' = 'india'): T[] {
  const nowMs = Date.now();
  const MAX_STALE_MS = 48 * 60 * 60 * 1000;
  const FRESH_MS = 24 * 60 * 60 * 1000;

  const evaluated = items
    .map((item) => {
      const text = `${item.headline ?? item.title ?? ''} ${item.summary ?? ''}`;
      const lower = text.toLowerCase();
      const isNoise = FOREIGN_NOISE_REGEXES.some((rx) => rx.test(lower));
      const relevance =
        mode === 'global'
          ? isNoise
            ? -100
            : 0
          : computeIndiaRelevance(text);
      const rawDate = item.publishedAt ?? item.postedAt ?? '';
      const parsedMs = Date.parse(rawDate);
      const timestamp = Number.isNaN(parsedMs) ? 0 : parsedMs;
      const ageMs = timestamp > 0 ? Math.max(0, nowMs - timestamp) : Number.MAX_SAFE_INTEGER;
      return { item, relevance, timestamp, ageMs };
    })
    .filter((entry) => entry.relevance >= 0);

  // Prune stories older than 48h when fresher stories exist so stale items never crowd the front page.
  const recentOnly = evaluated.filter((entry) => entry.ageMs <= MAX_STALE_MS);
  const pool = recentOnly.length > 0 ? recentOnly : evaluated;

  return pool
    .sort((a, b) => {
      const freshA = a.ageMs <= FRESH_MS ? 1 : 0;
      const freshB = b.ageMs <= FRESH_MS ? 1 : 0;
      if (freshA !== freshB) return freshB - freshA;

      if (mode === 'india') {
        const indiaA = a.relevance > 0 ? 1 : 0;
        const indiaB = b.relevance > 0 ? 1 : 0;
        if (indiaA !== indiaB) return indiaB - indiaA;
      }

      return b.timestamp - a.timestamp;
    })
    .map((entry) => entry.item);
}

function normalizeFeedArticle(
  item: QuickNewsFeedItem,
  index: number,
  section: 'topNews' | 'wb' | 'global' | 'tech' | 'entertainment'
): Article {
  const headline = cleanNewsText(item.headline);
  const summary = cleanNewsSummary(item.shortSummary, headline);
  const category = mapArticleCategory(item.category, section, headline, summary);
  const cleanedRawCategory = cleanNewsText(item.category);
  const isGenericRawLabel =
    !cleanedRawCategory || cleanedRawCategory.toLowerCase() === 'top news';
  const displayCategory =
    section === 'wb'
      ? cleanedRawCategory || 'WB'
      : section === 'global'
        ? cleanedRawCategory || 'Global'
        : section === 'tech'
          ? 'Tech'
          : section === 'entertainment'
            ? 'Entertainment'
            : isGenericRawLabel && category !== 'India'
              ? category
              : cleanedRawCategory || 'Top News';
  const externalLink = sanitizeHttpUrl(item.link);
  const id = (item.id ?? '').trim() || `${section}-${index}`;
  const publishedAt = cleanNewsText(item.pubDate);
  const wbRegion = section === 'wb' || category === 'WB' ? inferWbRegion(headline, summary) : undefined;
  const sanitizedExternalImg = sanitizeImageUrl(item.imageUrl);
  // Treat legacy generic fallback paths (e.g. /images/wb.jpg saved across every card)
  // as missing so assignVariedImages() picks distinct, subtopic-relevant visuals.
  const realExternalImg =
    sanitizedExternalImg && !isGenericFallbackImageUrl(sanitizedExternalImg)
      ? sanitizedExternalImg
      : undefined;

  return {
    id,
    slug: createSlug(headline, id),
    headline,
    summary,
    category,
    displayCategory,
    externalLink,
    author: getSourceHost(externalLink) ?? 'QuickNews IN Desk',
    location:
      wbRegion ??
      (section === 'wb' ? 'West Bengal' : section === 'global' ? 'International' : 'India'),
    publishedAt,
    readingTimeMinutes: 0,
    imageUrl: realExternalImg,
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

function normalizeNullableString(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = cleanNewsText(raw);
  if (!cleaned || cleaned.toLowerCase() === 'null' || cleaned.toLowerCase() === 'n/a') {
    return null;
  }
  return cleaned;
}

function normalizeJobVacancies(raw: unknown): JobVacancies {
  if (!raw) {
    return { totalCount: null, postWise: [] };
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as { totalCount?: unknown; postWise?: unknown };
    const totalCount =
      typeof obj.totalCount === 'number' && Number.isFinite(obj.totalCount) && obj.totalCount >= 0
        ? Math.floor(obj.totalCount)
        : null;
    const postWise: JobPostWiseVacancy[] = Array.isArray(obj.postWise)
      ? obj.postWise
          .filter((item): item is { postName?: unknown; count?: unknown } =>
            Boolean(item && typeof item === 'object')
          )
          .map((item) => ({
            postName: cleanNewsText(typeof item.postName === 'string' ? item.postName : ''),
            count:
              typeof item.count === 'number' && Number.isFinite(item.count) && item.count >= 0
                ? Math.floor(item.count)
                : 0,
          }))
          .filter((item) => item.postName.length > 0 && item.count > 0)
      : [];
    return { totalCount, postWise };
  }
  if (typeof raw === 'string') {
    const match = raw.replace(/,/g, '').match(/\b(\d{1,6})\b/);
    return {
      totalCount: match ? Number.parseInt(match[1], 10) : null,
      postWise: [],
    };
  }
  return { totalCount: null, postWise: [] };
}

export function formatVacanciesSummary(vacancies?: JobVacancies | null): string | null {
  if (!vacancies) return null;
  if (typeof vacancies.totalCount === 'number' && vacancies.totalCount > 0) {
    return `${vacancies.totalCount.toLocaleString('en-IN')} ${
      vacancies.totalCount === 1 ? 'Vacancy' : 'Vacancies'
    }`;
  }
  if (Array.isArray(vacancies.postWise) && vacancies.postWise.length > 0) {
    const sum = vacancies.postWise.reduce((acc, p) => acc + (p.count > 0 ? p.count : 0), 0);
    if (sum > 0) {
      return `${sum.toLocaleString('en-IN')} ${sum === 1 ? 'Vacancy' : 'Vacancies'}`;
    }
  }
  return null;
}

function normalizeFeedJob(item: QuickNewsFeedItem, index: number): JobListing {
  const title = cleanNewsText(item.headline);
  const summary = cleanNewsSummary(item.shortSummary, title);
  const rawCategory = cleanNewsText(item.category);
  const applyUrl = sanitizeHttpUrl(item.link) ?? '';
  const id = (item.id ?? '').trim() || `job-${index}`;
  const sanitizedExternalImg = sanitizeImageUrl(item.imageUrl);
  // Replace legacy /images/jobs.jpg (old metro photo) with varied exam/govt/office visuals.
  const realExternalImg =
    sanitizedExternalImg && !isGenericFallbackImageUrl(sanitizedExternalImg)
      ? sanitizedExternalImg
      : undefined;

  const pdfUrl = sanitizeHttpUrl(item.pdfUrl) ?? null;
  const officialApplyUrl = sanitizeHttpUrl(item.officialApplyUrl) ?? null;
  const applicationStartDate = normalizeNullableString(item.applicationStartDate);
  const applicationEndDate = normalizeNullableString(item.applicationEndDate);
  const educationQualification = normalizeNullableString(item.educationQualification);
  const experienceCriteria = normalizeNullableString(item.experienceCriteria);
  const organization = normalizeNullableString(item.organization);
  const department = normalizeNullableString(item.department);
  const location = normalizeNullableString(item.location);
  const salaryRange = normalizeNullableString(item.salaryRange);
  const logoUrl = sanitizeHttpUrl(item.logoUrl) ?? null;
  const vacancies = normalizeJobVacancies(item.vacancies);

  return {
    id,
    title,
    organization,
    department,
    category: mapJobCategory(rawCategory, title, summary),
    rawCategory: rawCategory || 'Government Jobs',
    location,
    qualification: educationQualification,
    postedAt: cleanNewsText(item.pubDate),
    lastDate: applicationEndDate,
    pdfUrl,
    officialApplyUrl,
    applicationStartDate,
    applicationEndDate,
    vacancies,
    educationQualification,
    experienceCriteria,
    salaryRange,
    applyUrl,
    summary,
    imageUrl: realExternalImg,
    logoUrl,
    source: 'firebase',
  };
}

export interface FetchQuickNewsResult {
  topNews: Article[];
  wb: Article[];
  jobs: JobListing[];
  global: Article[];
  tech: Article[];
  entertainment: Article[];
  updatedAt: string | null;
}

/**
 * Fetches live Top News, West Bengal news, Jobs, Global/World, Tech, and
 * Entertainment news directly from Firebase RTDB `/quicknews.json`. Cleans raw
 * HTML entities, filters unrelated noise, infers accurate topic categories, and
 * assigns unique topic-appropriate visuals via a shared per-feed-load `usedImageUrls` Set.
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
      global: [],
      tech: [],
      entertainment: [],
      updatedAt: null,
    };
  }

  // Per-feed-load Set ensuring no image URL is duplicated across cards in the feed.
  const usedImageUrls = new Set<string>();

  const rawTopNews = toFeedItemList(payload.topNews).map((item, idx) =>
    normalizeFeedArticle(item, idx, 'topNews')
  );
  // Route any explicitly Global/World-tagged stories out of Top News into the Global tab.
  const routedGlobalFromTop = rawTopNews.filter((a) => a.category === 'Global');
  const indiaTopNews = rawTopNews.filter((a) => a.category !== 'Global');

  const topNews = assignVariedImages(
    filterAndPrioritizeItems(
      indiaTopNews.length > 0 ? indiaTopNews : rawTopNews,
      'india'
    ),
    usedImageUrls
  ).map((article, idx) => ({ ...article, featured: idx === 0 }));

  const wb = assignVariedImages(
    filterAndPrioritizeItems(
      toFeedItemList(payload.wb).map((item, idx) => normalizeFeedArticle(item, idx, 'wb')),
      'india'
    ),
    usedImageUrls
  ).map((article, idx) => ({ ...article, featured: idx === 0 }));

  const jobs = assignVariedImages(
    filterAndPrioritizeItems(
      toFeedItemList(payload.jobs).map((item, idx) => normalizeFeedJob(item, idx)),
      'india'
    ).map((job) => ({ ...job, isJob: true })),
    usedImageUrls
  ).map(({ isJob: _isJob, ...job }) => job);

  const rawGlobalFeed = toFeedItemList(payload.global ?? payload.world).map((item, idx) =>
    normalizeFeedArticle(item, idx, 'global')
  );
  const seenGlobal = new Set<string>();
  const combinedGlobal: Article[] = [];
  for (const item of [...rawGlobalFeed, ...routedGlobalFromTop]) {
    const key = item.externalLink || item.id;
    if (seenGlobal.has(key)) continue;
    seenGlobal.add(key);
    combinedGlobal.push({ ...item, category: 'Global' });
  }

  const global = assignVariedImages(
    filterAndPrioritizeItems(combinedGlobal, 'global'),
    usedImageUrls
  ).map((article, idx) => ({
    ...article,
    featured: idx === 0,
  }));

  const tech = assignVariedImages(
    filterAndPrioritizeItems(
      toFeedItemList(payload.tech).map((item, idx) => normalizeFeedArticle(item, idx, 'tech')),
      'global'
    ),
    usedImageUrls
  ).map((article, idx) => ({ ...article, featured: idx === 0 }));

  const entertainment = assignVariedImages(
    filterAndPrioritizeItems(
      toFeedItemList(payload.entertainment).map((item, idx) =>
        normalizeFeedArticle(item, idx, 'entertainment')
      ),
      'india'
    ),
    usedImageUrls
  ).map((article, idx) => ({ ...article, featured: idx === 0 }));

  const updatedAt =
    typeof payload.updatedAt === 'string' && payload.updatedAt.trim()
      ? payload.updatedAt.trim()
      : null;

  return { topNews, wb, jobs, global, tech, entertainment, updatedAt };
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
        const list: JobListing[] = Object.entries(data)
          .filter(([, value]) => value && typeof value === 'object' && value.title && value.applyUrl)
          .map(([key, value]) => ({
            ...value,
            id: value.id || key,
            pdfUrl: sanitizeHttpUrl(value.pdfUrl) ?? null,
            officialApplyUrl: sanitizeHttpUrl(value.officialApplyUrl) ?? null,
            applicationStartDate: normalizeNullableString(value.applicationStartDate),
            applicationEndDate:
              normalizeNullableString(value.applicationEndDate) ??
              normalizeNullableString(value.lastDate),
            vacancies: normalizeJobVacancies(value.vacancies),
            educationQualification:
              normalizeNullableString(value.educationQualification) ??
              normalizeNullableString(value.qualification),
            experienceCriteria: normalizeNullableString(value.experienceCriteria),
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

export const LIVE_SCORE_FRESH_MS = 3 * 60 * 60 * 1000; // 3 hours

export interface FetchLiveScoresResult {
  matches: CricketMatch[];
  mode: 'firebase' | 'fallback';
  updatedAt: string | null;
}

const STATUS_PRIORITY: Record<CricketMatch['status'], number> = {
  LIVE: 0,
  STUMPS: 1,
  RESULT: 2,
  UPCOMING: 3,
};

function getLiveScoresEndpoint(): string {
  if (isFirebaseConfigured()) {
    return buildRtdbUrl('live_scores');
  }
  return `${DEFAULT_RTDB_BASE_URL}/live_scores.json`;
}

function normalizeMatchStatus(raw: unknown): CricketMatch['status'] {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (upper === 'LIVE' || upper === 'STUMPS' || upper === 'RESULT' || upper === 'UPCOMING') {
    return upper;
  }
  return 'UPCOMING';
}

export function isMatchLiveFresh(
  match: CricketMatch,
  mode: 'firebase' | 'fallback' = match.source === 'firebase' ? 'firebase' : 'fallback'
): boolean {
  if (mode !== 'firebase' || match.source !== 'firebase') return false;
  if (match.status !== 'LIVE') return false;
  if (!match.updatedAt) return false;
  const ts = Date.parse(match.updatedAt);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= LIVE_SCORE_FRESH_MS;
}

/**
 * Fetches live cricket & IPL scores from Firebase Realtime Database `/live_scores.json`.
 * Falls back gracefully to honest upcoming/no-live-feed preview entries when unavailable or empty.
 */
export async function fetchLiveScores(): Promise<FetchLiveScoresResult> {
  try {
    const response = await fetch(getLiveScoresEndpoint(), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`Firebase RTDB /live_scores responded with HTTP ${response.status}`);
    }
    const data = (await response.json()) as
      | Record<string, unknown>
      | Array<unknown>
      | null;

    if (data && typeof data === 'object') {
      const rootUpdatedAt =
        !Array.isArray(data) && typeof data.updatedAt === 'string' && data.updatedAt.trim()
          ? data.updatedAt.trim()
          : null;

      const rawContainer =
        !Array.isArray(data) && data.matches && typeof data.matches === 'object'
          ? (data.matches as Record<string, unknown> | Array<unknown>)
          : data;

      const entries: Array<[string, CricketMatch]> = Array.isArray(rawContainer)
        ? rawContainer.map((val, idx) => [String(idx), val as CricketMatch])
        : Object.entries(rawContainer as Record<string, CricketMatch>);

      const list: CricketMatch[] = entries
        .filter(
          ([, value]) =>
            Boolean(
              value &&
                typeof value === 'object' &&
                value.teamA &&
                typeof value.teamA === 'object' &&
                value.teamB &&
                typeof value.teamB === 'object'
            )
        )
        .map(([key, value]) => {
          const matchUpdatedAt =
            typeof value.updatedAt === 'string' && value.updatedAt.trim()
              ? value.updatedAt.trim()
              : rootUpdatedAt ?? undefined;
          return {
            ...value,
            id: typeof value.id === 'string' && value.id.trim() ? value.id.trim() : key,
            status: normalizeMatchStatus(value.status),
            series: typeof value.series === 'string' ? value.series : 'Cricket',
            summary: typeof value.summary === 'string' ? value.summary : '',
            updatedAt: matchUpdatedAt,
            source: 'firebase' as const,
          };
        })
        .sort((a, b) => {
          const freshA = isMatchLiveFresh(a, 'firebase') ? 0 : 1;
          const freshB = isMatchLiveFresh(b, 'firebase') ? 0 : 1;
          if (freshA !== freshB) return freshA - freshB;
          return STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
        });

      if (list.length > 0) {
        let latestUpdatedAt: string | null = rootUpdatedAt;
        let latestMs = latestUpdatedAt ? Date.parse(latestUpdatedAt) : -1;
        for (const m of list) {
          if (!m.updatedAt) continue;
          const ms = Date.parse(m.updatedAt);
          if (!Number.isNaN(ms) && ms > latestMs) {
            latestMs = ms;
            latestUpdatedAt = m.updatedAt;
          }
        }
        return { matches: list, mode: 'firebase', updatedAt: latestUpdatedAt };
      }
    }
  } catch (err) {
    console.warn('[QuickNews IN] Using fallback cricket schedule:', err);
  }

  return {
    matches: [...SAMPLE_SCORES].sort(
      (a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]
    ),
    mode: 'fallback',
    updatedAt: null,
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
