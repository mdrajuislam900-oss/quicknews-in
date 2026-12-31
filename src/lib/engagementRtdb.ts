import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Database,
  getDatabase,
  limitToLast,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  runTransaction,
  serverTimestamp,
} from 'firebase/database';
import { DEFAULT_RTDB_BASE_URL, getFirebaseDatabaseUrl } from './firebaseRtdb';

const VIEWED_SESSION_KEY = 'quicknews-viewed-articles-v1';
const LIKED_LOCAL_KEY = 'quicknews-liked-articles-v1';
const DEVICE_ID_LOCAL_KEY = 'quicknews-device-id-v1';
const COMMENT_COOLDOWN_MS = 5_000;
export const COMMENT_MAX_LENGTH = 300;
export const COMMENT_NAME_MAX_LENGTH = 40;

export interface ArticleStats {
  views: number;
  likes: number;
  commentsCount: number;
}

export interface ArticleComment {
  id: string;
  name: string;
  text: string;
  createdAt: number;
  deviceId?: string;
}

let cachedDb: Database | null = null;
const inFlightViews = new Set<string>();
let lastCommentPostedAt = 0;

function getRtdb(): Database | null {
  if (typeof window === 'undefined') return null;
  if (cachedDb) return cachedDb;

  try {
    const databaseURL = getFirebaseDatabaseUrl() || DEFAULT_RTDB_BASE_URL;
    const appName = 'quicknews-rtdb-engagement';
    const existingApp: FirebaseApp | undefined = getApps().find((a) => a.name === appName);
    const app = existingApp ?? initializeApp({ databaseURL }, appName);
    cachedDb = getDatabase(app);
    return cachedDb;
  } catch (err) {
    console.warn('[QuickNews IN] Unable to initialize Firebase RTDB engagement client:', err);
    return null;
  }
}

/**
 * Sanitizes an arbitrary article ID into a valid Firebase RTDB path key.
 * Firebase forbids `.`, `#`, `$`, `[`, `]`, and `/`.
 */
export function sanitizeRtdbKey(rawId: string): string {
  const cleaned = rawId
    .trim()
    .replace(/[.#$/[\]]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || 'story').slice(0, 128);
}

function toSafeCount(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return 0;
  return Math.floor(raw);
}

function countCommentsNode(raw: unknown): number {
  if (!raw || typeof raw !== 'object') return 0;
  return Object.values(raw as Record<string, unknown>).filter(
    (entry) => entry && typeof entry === 'object'
  ).length;
}

export function formatCompactCount(count: number): string {
  const safe = toSafeCount(count);
  if (safe < 1000) return String(safe);
  if (safe < 1_000_000) {
    const k = safe / 1000;
    return `${k >= 100 || Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  const m = safe / 1_000_000;
  return `${m >= 100 || Number.isInteger(m) ? m.toFixed(0) : m.toFixed(1).replace(/\.0$/, '')}M`;
}

export function formatViewsLabel(count: number): string {
  const safe = toSafeCount(count);
  return `${formatCompactCount(safe)} ${safe === 1 ? 'view' : 'views'}`;
}

function readStoredIdSet(storage: Storage | null, key: string): Set<string> {
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

function writeStoredIdSet(storage: Storage | null, key: string, set: Set<string>): void {
  if (!storage) return;
  try {
    // Keep storage bounded to the most recent 500 keys.
    const arr = Array.from(set).slice(-500);
    storage.setItem(key, JSON.stringify(arr));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

function getSafeStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Returns a stable anonymous device/reader ID stored in `localStorage`
 * so likes and comments can be tracked per device without requiring login.
 */
export function getOrCreateDeviceId(): string {
  const storage = getSafeStorage('local');
  if (storage) {
    try {
      const existing = storage.getItem(DEVICE_ID_LOCAL_KEY);
      if (existing && existing.length >= 6) return existing;
    } catch {
      // Ignore storage read errors.
    }
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  const deviceId = `qn-${randomPart}`;

  if (storage) {
    try {
      storage.setItem(DEVICE_ID_LOCAL_KEY, deviceId);
    } catch {
      // Ignore storage write errors.
    }
  }
  return deviceId;
}

export function isArticleLiked(articleId: string): boolean {
  const key = sanitizeRtdbKey(articleId);
  const liked = readStoredIdSet(getSafeStorage('local'), LIKED_LOCAL_KEY);
  return liked.has(key);
}

function setArticleLikedLocally(articleId: string, isLiked: boolean): void {
  const key = sanitizeRtdbKey(articleId);
  const storage = getSafeStorage('local');
  const liked = readStoredIdSet(storage, LIKED_LOCAL_KEY);
  if (isLiked) {
    liked.add(key);
  } else {
    liked.delete(key);
  }
  writeStoredIdSet(storage, LIKED_LOCAL_KEY, liked);
}

function hasViewedInSession(articleId: string): boolean {
  const key = sanitizeRtdbKey(articleId);
  if (inFlightViews.has(key)) return true;
  const viewed = readStoredIdSet(getSafeStorage('session'), VIEWED_SESSION_KEY);
  return viewed.has(key);
}

function markViewedInSession(articleId: string): void {
  const key = sanitizeRtdbKey(articleId);
  const storage = getSafeStorage('session');
  const viewed = readStoredIdSet(storage, VIEWED_SESSION_KEY);
  viewed.add(key);
  writeStoredIdSet(storage, VIEWED_SESSION_KEY, viewed);
}

/**
 * Live listener on `articles` in Firebase Realtime Database so every feed card,
 * hero story, and job card displays accurate real-time views, likes, and comments counts.
 */
export function subscribeAllNewsStats(
  onChange: (statsMap: Record<string, ArticleStats>) => void
): () => void {
  const db = getRtdb();
  if (!db) return () => {};

  const articlesRef = ref(db, 'articles');
  return onValue(
    articlesRef,
    (snapshot) => {
      const val = snapshot.val() as Record<
        string,
        { views?: unknown; likes?: unknown; comments?: unknown }
      > | null;
      if (!val || typeof val !== 'object') {
        onChange({});
        return;
      }
      const next: Record<string, ArticleStats> = {};
      for (const [key, entry] of Object.entries(val)) {
        if (!entry || typeof entry !== 'object') continue;
        next[key] = {
          views: toSafeCount(entry.views),
          likes: toSafeCount(entry.likes),
          commentsCount: countCommentsNode(entry.comments),
        };
      }
      onChange(next);
    },
    (error) => {
      console.warn('[QuickNews IN] Unable to subscribe to articles engagement:', error.message);
    }
  );
}

/**
 * Live listener on `articles/{articleId}` for an open Reader Modal view.
 */
export function subscribeArticleStats(
  articleId: string,
  onChange: (stats: ArticleStats) => void
): () => void {
  const db = getRtdb();
  if (!db) return () => {};

  const key = sanitizeRtdbKey(articleId);
  const articleRef = ref(db, `articles/${key}`);
  return onValue(
    articleRef,
    (snapshot) => {
      const val = snapshot.val() as {
        views?: unknown;
        likes?: unknown;
        comments?: unknown;
      } | null;
      onChange({
        views: toSafeCount(val?.views),
        likes: toSafeCount(val?.likes),
        commentsCount: countCommentsNode(val?.comments),
      });
    },
    (error) => {
      console.warn(`[QuickNews IN] Unable to subscribe to articles/${key}:`, error.message);
    }
  );
}

/**
 * Atomically increments `articles/{articleId}/views` once per browser session.
 * Uses both an in-memory guard and `sessionStorage`. Only invoked when a user
 * explicitly clicks/opens an article inside the Reader Modal.
 */
export async function recordArticleView(articleId: string): Promise<void> {
  const db = getRtdb();
  if (!db) return;

  const key = sanitizeRtdbKey(articleId);
  if (hasViewedInSession(key)) return;

  inFlightViews.add(key);
  markViewedInSession(key);

  try {
    const viewsRef = ref(db, `articles/${key}/views`);
    await runTransaction(viewsRef, (current) => toSafeCount(current) + 1);
  } catch (error) {
    console.warn(`[QuickNews IN] Could not increment view count for ${key}:`, error);
    // Allow retry if the session hasn't actually recorded the view due to network/rules error.
    const storage = getSafeStorage('session');
    const viewed = readStoredIdSet(storage, VIEWED_SESSION_KEY);
    viewed.delete(key);
    writeStoredIdSet(storage, VIEWED_SESSION_KEY, viewed);
  } finally {
    inFlightViews.delete(key);
  }
}

/**
 * Toggles like/unlike for an article using an atomic Firebase RTDB transaction at
 * `articles/{articleId}/likes` and tracks per-device state in `localStorage`.
 */
export async function toggleArticleLike(
  articleId: string
): Promise<{ liked: boolean; likes: number | null; deviceId: string }> {
  const db = getRtdb();
  const deviceId = getOrCreateDeviceId();
  const currentlyLiked = isArticleLiked(articleId);
  const nextLiked = !currentlyLiked;
  const delta = nextLiked ? 1 : -1;

  if (!db) {
    throw new Error('Unable to reach database right now. Please try again.');
  }

  const key = sanitizeRtdbKey(articleId);
  setArticleLikedLocally(key, nextLiked);

  try {
    const likesRef = ref(db, `articles/${key}/likes`);
    const result = await runTransaction(likesRef, (current) =>
      Math.max(0, toSafeCount(current) + delta)
    );
    const updatedCount = result.snapshot.exists() ? toSafeCount(result.snapshot.val()) : null;
    return { liked: nextLiked, likes: updatedCount, deviceId };
  } catch (error) {
    // Revert local liked flag if the database transaction was rejected.
    setArticleLikedLocally(key, currentlyLiked);
    throw error instanceof Error
      ? error
      : new Error('Could not update like count. Please check database rules.');
  }
}

/**
 * Live listener on `articles/{articleId}/comments` returning latest comments first.
 */
export function subscribeArticleComments(
  articleId: string,
  onChange: (comments: ArticleComment[]) => void,
  onError?: (message: string) => void
): () => void {
  const db = getRtdb();
  if (!db) {
    onChange([]);
    return () => {};
  }

  const key = sanitizeRtdbKey(articleId);
  const commentsQuery = query(
    ref(db, `articles/${key}/comments`),
    orderByChild('createdAt'),
    limitToLast(100)
  );

  return onValue(
    commentsQuery,
    (snapshot) => {
      const val = snapshot.val() as Record<
        string,
        { name?: unknown; text?: unknown; createdAt?: unknown; deviceId?: unknown }
      > | null;

      if (!val || typeof val !== 'object') {
        onChange([]);
        return;
      }

      const list: ArticleComment[] = Object.entries(val)
        .filter(([, entry]) => entry && typeof entry === 'object' && typeof entry.text === 'string')
        .map(([id, entry]) => ({
          id,
          name:
            typeof entry.name === 'string' && entry.name.trim()
              ? entry.name.trim().slice(0, COMMENT_NAME_MAX_LENGTH)
              : 'Reader',
          text: String(entry.text).trim().slice(0, COMMENT_MAX_LENGTH),
          createdAt:
            typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt)
              ? entry.createdAt
              : Date.now(),
          deviceId: typeof entry.deviceId === 'string' ? entry.deviceId : undefined,
        }))
        .filter((c) => c.text.length > 0)
        .sort((a, b) => b.createdAt - a.createdAt);

      onChange(list);
    },
    (error) => {
      console.warn(`[QuickNews IN] Unable to subscribe to comments for ${key}:`, error.message);
      onError?.('Comments could not be loaded right now.');
    }
  );
}

/**
 * Validates and posts a new comment under `articles/{articleId}/comments` with `serverTimestamp()`.
 */
export async function postArticleComment(
  articleId: string,
  input: { name?: string; text: string }
): Promise<void> {
  const cleanText = input.text.replace(/\r\n/g, '\n').trim();
  if (!cleanText) {
    throw new Error('Please write a comment before posting.');
  }
  if (cleanText.length > COMMENT_MAX_LENGTH) {
    throw new Error(`Comment must be ${COMMENT_MAX_LENGTH} characters or fewer.`);
  }

  const now = Date.now();
  if (now - lastCommentPostedAt < COMMENT_COOLDOWN_MS) {
    throw new Error('Please wait a few seconds before posting another comment.');
  }

  const db = getRtdb();
  if (!db) {
    throw new Error('Unable to connect to the comment server right now.');
  }

  const cleanName = (input.name ?? '').trim().slice(0, COMMENT_NAME_MAX_LENGTH) || 'Reader';
  const deviceId = getOrCreateDeviceId();
  const key = sanitizeRtdbKey(articleId);

  await push(ref(db, `articles/${key}/comments`), {
    name: cleanName,
    text: cleanText,
    createdAt: serverTimestamp(),
    deviceId,
  });

  lastCommentPostedAt = Date.now();
}
