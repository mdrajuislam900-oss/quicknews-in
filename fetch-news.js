/**
 * Automated news & recruitment feed fetcher for QuickNews IN.
 * Designed to run on Node.js 20+ via GitHub Actions (zero hosting cost).
 *
 * Required environment variables:
 *   - GEMINI_API_KEY           Google Gemini API key
 *   - FIREBASE_DATABASE_URL    Firebase Realtime Database URL (e.g. https://project.firebaseio.com)
 *   - FIREBASE_DATABASE_SECRET Firebase RTDB database secret / auth token
 *
 * Output written via HTTP PUT to:
 *   ${FIREBASE_DATABASE_URL}/quicknews.json?auth=${FIREBASE_DATABASE_SECRET}
 *
 * Payload shape:
 *   {
 *     topNews:  Array<{ id, headline, shortSummary, category, link, pubDate }>,
 *     wb:       Array<{ id, headline, shortSummary, category, link, pubDate }>,
 *     jobs:     Array<{ id, headline, shortSummary, category, link, pubDate }>,
 *     updatedAt: string (ISO 8601)
 *   }
 */

import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const FIREBASE_DATABASE_URL = (process.env.FIREBASE_DATABASE_URL || '').trim().replace(/\/+$/, '');
const FIREBASE_DATABASE_SECRET = (process.env.FIREBASE_DATABASE_SECRET || '').trim();

const MAX_ITEMS_PER_SECTION = 8;
const REQUEST_TIMEOUT_MS = 15_000;
const GEMINI_MODEL = 'gemini-helium';

const FEED_SOURCES = {
  topNews: {
    label: 'Top News',
    urls: [
      'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en',
      'https://timesofindia.indiatimes.com/rssfeedstopstories.cms',
    ],
  },
  wb: {
    label: 'WB',
    urls: [
      'https://news.google.com/rss/search?q=West+Bengal+OR+Kolkata+OR+Malda+news&hl=en-IN&gl=IN&ceid=IN:en',
      'https://news.google.com/rss/search?q=West+Bengal+civic+power+transport&hl=en-IN&gl=IN&ceid=IN:en',
    ],
  },
  jobs: {
    label: 'Jobs',
    urls: [
      'https://news.google.com/rss/search?q=WBPSC+OR+SSC+OR+Railway+OR+West+Bengal+government+job+recruitment&hl=en-IN&gl=IN&ceid=IN:en',
      'https://news.google.com/rss/search?q=India+PSU+government+recruitment+notification&hl=en-IN&gl=IN&ceid=IN:en',
    ],
  },
};

const RESPONSE_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      index: {
        type: 'integer',
        description: 'Zero-based index matching the input item.',
      },
      headline: {
        type: 'string',
        description: 'Clean, original, crisp English newsroom headline (under 110 characters).',
      },
      shortSummary: {
        type: 'string',
        description: 'Original 1-2 sentence English summary without copying source phrasing verbatim.',
      },
      category: {
        type: 'string',
        description: 'Concise category label (e.g., Top News, WB, Jobs, India, Politics, Tech, Sports, Business).',
      },
    },
    required: ['index', 'headline', 'shortSummary', 'category'],
  },
};

function assertEnv() {
  const missing = [];
  if (!GEMINI_API_KEY) missing.push('GEMINI_API_KEY');
  if (!FIREBASE_DATABASE_URL) missing.push('FIREBASE_DATABASE_URL');
  if (!FIREBASE_DATABASE_SECRET) missing.push('FIREBASE_DATABASE_SECRET');

  if (missing.length > 0) {
    throw new Error(`Missing required environment variable(s): ${missing.join(', ')}`);
  }
}

function decodeXmlEntities(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripHtml(text) {
  return decodeXmlEntities(text)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
}

function extractAtomLink(block) {
  const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i);
  if (hrefMatch) return decodeXmlEntities(hrefMatch[1]).trim();
  return stripHtml(extractTag(block, 'link'));
}

function parseRssXml(xml) {
  const items = [];
  const itemBlocks = [
    ...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi),
    ...xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi),
  ];

  for (const match of itemBlocks) {
    const block = match[1];
    const title = stripHtml(extractTag(block, 'title'));
    const link = extractAtomLink(block);
    const rawDesc =
      extractTag(block, 'description') ||
      extractTag(block, 'summary') ||
      extractTag(block, 'content:encoded');
    const description = stripHtml(rawDesc).slice(0, 450);
    const rawDate =
      extractTag(block, 'pubDate') ||
      extractTag(block, 'published') ||
      extractTag(block, 'updated');
    const parsedTime = rawDate ? new Date(decodeXmlEntities(rawDate)).getTime() : Date.now();
    const pubDate = Number.isNaN(parsedTime)
      ? new Date().toISOString()
      : new Date(parsedTime).toISOString();

    if (!title || !link || !/^https?:\/\//i.test(link)) continue;
    items.push({ title, link, description, pubDate });
  }

  return items;
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'QuickNewsIN-FeedBot/1.0 (+https://quicknewsin.example)',
        Accept: 'application/rss+xml, application/xml, text/xml, application/json;q=0.9, */*;q=0.8',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSectionRss(sectionKey, config) {
  const collected = [];
  const seenLinks = new Set();
  const seenTitles = new Set();

  for (const url of config.urls) {
    try {
      const response = await fetchWithTimeout(url);
      if (!response.ok) {
        console.warn(`[${sectionKey}] Feed returned HTTP ${response.status}: ${url}`);
        continue;
      }
      const xml = await response.text();
      const parsed = parseRssXml(xml);

      for (const item of parsed) {
        const normalizedTitle = item.title.toLowerCase().replace(/\s+/g, ' ').trim();
        if (seenLinks.has(item.link) || seenTitles.has(normalizedTitle)) continue;
        seenLinks.add(item.link);
        seenTitles.add(normalizedTitle);
        collected.push(item);
      }
    } catch (error) {
      console.warn(`[${sectionKey}] Failed to fetch ${url}:`, error.message);
    }
  }

  return collected
    .sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime())
    .slice(0, MAX_ITEMS_PER_SECTION);
}

function makeItemId(sectionKey, link, index) {
  const hash = crypto.createHash('sha1').update(link).digest('hex').slice(0, 10);
  return `${sectionKey}-${hash}-${index}`;
}

async function rewriteSectionWithGemini(ai, sectionKey, defaultCategory, rawItems) {
  if (rawItems.length === 0) return [];

  const compactInput = rawItems.map((item, index) => ({
    index,
    title: item.title,
    snippet: item.description,
  }));

  const systemInstruction =
    sectionKey === 'jobs'
      ? 'You are the Jobs & Recruitment editor for QuickNews IN. Rewrite each recruitment alert into clean, original, factual English JSON. Mention the recruiting organization, role, or exam clearly when present. Do not invent dates, fees, or URLs. Keep headlines crisp and under 105 characters, and shortSummary to 1-2 factual sentences.'
      : sectionKey === 'wb'
        ? 'You are the West Bengal desk editor for QuickNews IN. Rewrite each RSS headline and snippet into clean, original, neutral English journalism. Do not copy publisher branding or suffix tags like "- The Hindu". Keep headlines crisp and under 105 characters, and shortSummary to 1-2 concise factual sentences.'
        : 'You are the Top News editor for QuickNews IN. Rewrite each Indian news item into clean, original, neutral English journalism. Strip publisher suffixes. Keep headlines crisp and under 105 characters, and shortSummary to 1-2 concise factual sentences.';

  const maxAttempts = 3;
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input:
          `Rewrite all ${compactInput.length} items below into clean, original English JSON. ` +
          `Use default category "${defaultCategory}" (or a tight fitting sub-category for Top News).\n\n` +
          JSON.stringify(compactInput),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        throw new Error('Gemini returned empty output_text');
      }

      const rewritten = JSON.parse(rawJson);
      if (!Array.isArray(rewritten)) {
        throw new Error('Gemini response was not a JSON array');
      }

      const byIndex = new Map();
      for (const entry of rewritten) {
        if (entry && typeof entry.index === 'number') {
          byIndex.set(entry.index, entry);
        }
      }

      return rawItems.map((original, index) => {
        const aiEntry = byIndex.get(index);
        const fallbackHeadline = original.title.replace(/\s+-\s+[^-]+$/, '').trim() || original.title;
        const headline =
          typeof aiEntry?.headline === 'string' && aiEntry.headline.trim().length > 5
            ? aiEntry.headline.trim()
            : fallbackHeadline;
        const shortSummary =
          typeof aiEntry?.shortSummary === 'string' && aiEntry.shortSummary.trim().length > 10
            ? aiEntry.shortSummary.trim()
            : original.description || fallbackHeadline;
        const category =
          typeof aiEntry?.category === 'string' && aiEntry.category.trim().length > 1
            ? aiEntry.category.trim()
            : defaultCategory;

        return {
          id: makeItemId(sectionKey, original.link, index),
          headline,
          shortSummary,
          category,
          link: original.link,
          pubDate: original.pubDate,
        };
      });
    } catch (error) {
      lastError = error;
      console.warn(`[${sectionKey}] Gemini attempt ${attempt}/${maxAttempts} failed:`, error.message);
      if (attempt < maxAttempts) {
        const backoffMs = 1500 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }
  }

  throw new Error(`[${sectionKey}] Failed to rewrite items via Gemini: ${lastError?.message}`);
}

async function pushToFirebase(payload) {
  const endpoint = `${FIREBASE_DATABASE_URL}/quicknews.json?auth=${encodeURIComponent(FIREBASE_DATABASE_SECRET)}`;
  const response = await fetchWithTimeout(endpoint, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`Firebase RTDB PUT failed (HTTP ${response.status}): ${errorBody.slice(0, 300)}`);
  }
}

async function main() {
  assertEnv();

  const ai = new GoogleGenAI({
    apiKey: GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  console.log('Fetching RSS feeds for Top News, WB, and Jobs...');
  const [rawTopNews, rawWb, rawJobs] = await Promise.all([
    fetchSectionRss('topNews', FEED_SOURCES.topNews),
    fetchSectionRss('wb', FEED_SOURCES.wb),
    fetchSectionRss('jobs', FEED_SOURCES.jobs),
  ]);

  console.log(
    `Fetched RSS items -> topNews: ${rawTopNews.length}, wb: ${rawWb.length}, jobs: ${rawJobs.length}`
  );

  if (rawTopNews.length === 0 && rawWb.length === 0 && rawJobs.length === 0) {
    throw new Error('No RSS items could be fetched from any configured feed.');
  }

  console.log(`Rewriting items via Gemini (${GEMINI_MODEL})...`);
  const [topNews, wb, jobs] = await Promise.all([
    rewriteSectionWithGemini(ai, 'topNews', FEED_SOURCES.topNews.label, rawTopNews),
    rewriteSectionWithGemini(ai, 'wb', FEED_SOURCES.wb.label, rawWb),
    rewriteSectionWithGemini(ai, 'jobs', FEED_SOURCES.jobs.label, rawJobs),
  ]);

  const payload = {
    topNews,
    wb,
    jobs,
    updatedAt: new Date().toISOString(),
  };

  console.log('Pushing grouped feed payload to Firebase Realtime Database (/quicknews.json)...');
  await pushToFirebase(payload);

  console.log(
    `Done! Updated /quicknews.json at ${payload.updatedAt} (topNews: ${topNews.length}, wb: ${wb.length}, jobs: ${jobs.length})`
  );
}

main().catch((error) => {
  console.error('[fetch-news] Fatal error:', error);
  process.exit(1);
});
