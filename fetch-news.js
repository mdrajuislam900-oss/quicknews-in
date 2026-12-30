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
 * Optional environment variable:
 *   - SITE_URL                 Public site origin (e.g. https://quicknews-in.vercel.app)
 *                              to turn category fallback paths into absolute HTTPS URLs.
 *
 * Payload shape:
 *   {
 *     topNews:  Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     wb:       Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     jobs:     Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     global:   Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     updatedAt: string (ISO 8601)
 *   }
 */

import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const FIREBASE_DATABASE_URL = (process.env.FIREBASE_DATABASE_URL || '').trim().replace(/\/+$/, '');
const FIREBASE_DATABASE_SECRET = (process.env.FIREBASE_DATABASE_SECRET || '').trim();
const SITE_URL = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');

const MAX_ITEMS_PER_SECTION = 12;
const MAX_AGE_PRIMARY_HOURS = 24;
const MAX_AGE_HARD_HOURS = 48;
const REQUEST_TIMEOUT_MS = 15_000;
const GEMINI_MODEL = 'gemini-helium';

const FEED_SOURCES = {
  topNews: {
    label: 'Top News',
    urls: [
      'https://news.google.com/rss/search?q=(India+OR+Delhi+OR+Mumbai+OR+Bengaluru+OR+Kolkata+OR+Parliament+OR+RBI+OR+ISRO)+when:1d&hl=en-IN&gl=IN&ceid=IN:en',
      'https://news.google.com/rss/search?q=India+top+news+when:1d&hl=en-IN&gl=IN&ceid=IN:en',
      'https://timesofindia.indiatimes.com/rssfeedstopstories.cms',
      'https://www.thehindu.com/news/national/feeder/default.rss',
    ],
  },
  wb: {
    label: 'WB',
    urls: [
      'https://news.google.com/rss/search?q=(West+Bengal+OR+Kolkata+OR+Malda+OR+Siliguri+OR+Howrah+OR+Darjeeling)+when:2d&hl=en-IN&gl=IN&ceid=IN:en',
      'https://news.google.com/rss/search?q=West+Bengal+(civic+OR+power+OR+transport+OR+metro+OR+WBSEDCL+OR+election+OR+weather)+when:2d&hl=en-IN&gl=IN&ceid=IN:en',
    ],
  },
  jobs: {
    label: 'Jobs',
    urls: [
      'https://news.google.com/rss/search?q=(WBPSC+OR+SSC+OR+Railway+OR+IBPS+OR+UPSC+OR+WBSEDCL)+recruitment+when:2d&hl=en-IN&gl=IN&ceid=IN:en',
      'https://news.google.com/rss/search?q=India+PSU+government+job+notification+when:2d&hl=en-IN&gl=IN&ceid=IN:en',
    ],
  },
  global: {
    label: 'Global',
    urls: [
      'https://news.google.com/rss/headlines/section/topic/WORLD?hl=en-IN&gl=IN&ceid=IN:en',
      'https://feeds.bbci.co.uk/news/world/rss.xml',
      'https://www.thehindu.com/news/international/feeder/default.rss',
    ],
  },
};

const INDIA_WB_KEYWORDS = [
  'india', 'indian', 'bharat', 'west bengal', 'bengal', 'kolkata', 'calcutta',
  'malda', 'siliguri', 'howrah', 'darjeeling', 'jalpaiguri', 'asansol', 'durgapur',
  'cooch behar', 'murshidabad', 'nadia', 'hooghly', 'salt lake', 'delhi', 'new delhi',
  'mumbai', 'bengaluru', 'bangalore', 'chennai', 'hyderabad', 'pune', 'ahmedabad',
  'jaipur', 'lucknow', 'patna', 'guwahati', 'noida', 'gurugram', 'kerala', 'maharashtra',
  'tamil nadu', 'karnataka', 'odisha', 'assam', 'bihar', 'gujarat', 'uttar pradesh',
  'modi', 'parliament', 'lok sabha', 'rajya sabha', 'bjp', 'congress', 'tmc',
  'trinamool', 'mamata', 'amit shah', 'rahul gandhi', 'rbi', 'sebi', 'sensex', 'nifty',
  'rupee', 'inr', 'crore', 'lakh', 'isro', 'upsc', 'ssc', 'wbpsc', 'wbsedcl', 'rrb',
  'ibps', 'neet', 'jee', 'bcci', 'ipl', 'team india', 'rohit sharma', 'virat kohli',
  'jasprit bumrah', 'mohun bagan', 'east bengal', 'calcutta high court', 'high court',
  'supreme court of india', 'iit', 'iim', 'aiims', 'indian railways', 'vande bharat',
  'upi', 'gst', 'aadhaar', 'bollywood', 'tollywood', 'bengali', 'psu', 'sarkari',
];

const FOREIGN_NOISE_PATTERNS = [
  /\b(us|u\.s\.|american)\s+(district|state|county|federal|superior)\s+court\b/i,
  /\b(florida|texas|california|ohio|georgia|michigan|arizona|nevada|illinois|pennsylvania|virginia|wisconsin|minnesota|colorado|seattle|chicago|atlanta|miami|dallas|houston|detroit|boston|manhattan|brooklyn)\s+(court|judge|police|sheriff|county|resident|woman|man|couple|teen)\b/i,
  /\b(county\s+jail|mugshot|restraining\s+order|custody\s+battle|alimony|divorce\s+filing|prenup|child\s+support)\b/i,
  /\b(kardashian|jenner|tmz|paparazzi|wardrobe\s+malfunction|reality\s+tv|dating\s+rumou?r|breakup\s+rumou?r|british\s+royal|meghan\s+markle|prince\s+harry|buckingham\s+palace)\b/i,
  /\b(nfl|nba|mlb|nhl|nascar|super\s+bowl|college\s+football|march\s+madness)\b/i,
  /\b(fox\s+news|new\s+york\s+post|page\s+six|people\s+magazine|us\s+weekly|e!\s+news)\b/i,
];

const GLOBAL_WORLD_KEYWORDS = [
  'united nations', 'un ', 'g20', 'g7', 'nato', 'european union', 'eu ', 'who', 'imf',
  'world bank', 'summit', 'diplomacy', 'treaty', 'ceasefire', 'tariff', 'trade deal',
  'climate', 'sanctions', 'oil price', 'central bank', 'federal reserve', 'geopolit',
  'middle east', 'ukraine', 'russia', 'china', 'japan', 'south korea', 'europe',
  'africa', 'latin america', 'australia', 'canada', 'uk ', 'britain', 'france',
  'germany', 'israel', 'gaza', 'iran', 'pacific', 'election', 'parliament', 'president',
  'prime minister', 'global', 'international', 'world',
];

function getRelevanceScore(item, sectionKey) {
  const text = `${item.title || ''} ${item.description || ''}`.toLowerCase();
  const isForeignNoise = FOREIGN_NOISE_PATTERNS.some((pattern) => pattern.test(text));

  if (sectionKey === 'global') {
    let globalScore = 0;
    for (const kw of GLOBAL_WORLD_KEYWORDS) {
      if (text.includes(kw)) globalScore += 2;
    }
    if (isForeignNoise && globalScore < 2) {
      return -100; // Drop tabloid celebrity gossip and petty local county stories from Global too.
    }
    if (isForeignNoise) {
      globalScore -= 4;
    }
    return globalScore;
  }

  let score = 0;

  for (const kw of INDIA_WB_KEYWORDS) {
    if (text.includes(kw)) {
      score += 2;
      if (sectionKey === 'wb' && ['west bengal', 'kolkata', 'malda', 'siliguri', 'howrah', 'darjeeling', 'wbsedcl', 'tmc', 'mamata'].includes(kw)) {
        score += 3;
      }
      if (sectionKey === 'jobs' && ['wbpsc', 'ssc', 'railway', 'rrb', 'ibps', 'upsc', 'wbsedcl', 'psu', 'recruitment'].includes(kw)) {
        score += 3;
      }
    }
  }

  if (isForeignNoise && score < 2) {
    return -100; // Drop unrelated foreign celebrity/US local court stories.
  }
  if (isForeignNoise) {
    score -= 4;
  }

  return score;
}

function withSiteUrl(relativePath) {
  return SITE_URL ? `${SITE_URL}${relativePath}` : relativePath;
}

const CATEGORY_FALLBACK_IMAGES = {
  'top news': withSiteUrl('/images/top-news.jpg'),
  india: withSiteUrl('/images/top-news.jpg'),
  politics: withSiteUrl('/images/top-news.jpg'),
  wb: withSiteUrl('/images/wb.jpg'),
  'west bengal': withSiteUrl('/images/wb.jpg'),
  'north bengal': withSiteUrl('/images/wb-north.jpg'),
  jobs: withSiteUrl('/images/jobs.jpg'),
  tech: withSiteUrl('/images/tech.jpg'),
  technology: withSiteUrl('/images/tech.jpg'),
  sports: withSiteUrl('/images/sports.jpg'),
  cricket: withSiteUrl('/images/sports.jpg'),
  business: withSiteUrl('/images/business.jpg'),
  economy: withSiteUrl('/images/business.jpg'),
  entertainment: withSiteUrl('/images/entertainment.jpg'),
  global: withSiteUrl('/images/global.jpg'),
  world: withSiteUrl('/images/global.jpg'),
};

function getFallbackImageUrl(sectionKey, category, headline = '', summary = '') {
  const text = `${category || ''} ${headline} ${summary}`.toLowerCase();

  if (sectionKey === 'jobs') return CATEGORY_FALLBACK_IMAGES.jobs;
  if (sectionKey === 'global') return CATEGORY_FALLBACK_IMAGES.global;
  if (sectionKey === 'wb' || text.includes('west bengal') || text.includes('kolkata')) {
    if (
      text.includes('north bengal') ||
      text.includes('siliguri') ||
      text.includes('darjeeling') ||
      text.includes('jalpaiguri') ||
      text.includes('malda')
    ) {
      return CATEGORY_FALLBACK_IMAGES['north bengal'];
    }
    return CATEGORY_FALLBACK_IMAGES.wb;
  }

  const catLower = (category || '').toLowerCase();
  if (catLower.includes('global') || catLower.includes('world') || catLower.includes('internat')) {
    return CATEGORY_FALLBACK_IMAGES.global;
  }
  if (catLower.includes('tech') || catLower.includes('ai') || catLower.includes('isro')) {
    return CATEGORY_FALLBACK_IMAGES.tech;
  }
  if (catLower.includes('sport') || catLower.includes('cricket') || catLower.includes('ipl')) {
    return CATEGORY_FALLBACK_IMAGES.sports;
  }
  if (catLower.includes('business') || catLower.includes('market') || catLower.includes('econom')) {
    return CATEGORY_FALLBACK_IMAGES.business;
  }
  if (catLower.includes('entertain') || catLower.includes('cinema') || catLower.includes('bollywood')) {
    return CATEGORY_FALLBACK_IMAGES.entertainment;
  }
  if (catLower.includes('job') || catLower.includes('recruit')) {
    return CATEGORY_FALLBACK_IMAGES.jobs;
  }
  return CATEGORY_FALLBACK_IMAGES['top news'];
}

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
        description: 'Original 2-3 sentence English summary without copying source phrasing verbatim.',
      },
      category: {
        type: 'string',
        description: 'Concise category label (e.g., Top News, WB, Jobs, India, Global, Politics, Tech, Sports, Business).',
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

function getAttr(tag, attrName) {
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*["']([^"']+)["']`, 'i');
  const match = tag.match(regex);
  return match ? decodeXmlEntities(match[1]).trim() : '';
}

function sanitizeImageUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const url = decodeXmlEntities(raw).trim();
  if (!/^https?:\/\//i.test(url)) return '';
  const lower = url.toLowerCase();
  // Filter out tracking pixels, favicons, data URIs, and tiny SVG icons.
  if (
    lower.includes('1x1') ||
    lower.includes('pixel.') ||
    lower.includes('/pixel') ||
    lower.includes('spacer') ||
    lower.includes('favicon') ||
    lower.includes('doubleclick') ||
    lower.endsWith('.svg')
  ) {
    return '';
  }
  return url;
}

function extractImageUrl(block, rawDescHtml) {
  // 1. <media:content ... url="..."> (prefer widest image if multiple exist)
  const mediaContents = [...block.matchAll(/<media:content\b[^>]*>/gi)].map((m) => m[0]);
  let bestMediaUrl = '';
  let bestWidth = -1;
  for (const tag of mediaContents) {
    const medium = getAttr(tag, 'medium').toLowerCase();
    const type = getAttr(tag, 'type').toLowerCase();
    const url = sanitizeImageUrl(getAttr(tag, 'url'));
    if (!url) continue;
    if (medium && medium !== 'image') continue;
    if (type && !type.startsWith('image/')) continue;
    const width = Number.parseInt(getAttr(tag, 'width'), 10) || 0;
    if (width >= bestWidth) {
      bestWidth = width;
      bestMediaUrl = url;
    }
  }
  if (bestMediaUrl) return bestMediaUrl;

  // 2. <media:thumbnail ... url="...">
  const mediaThumbs = [...block.matchAll(/<media:thumbnail\b[^>]*>/gi)].map((m) => m[0]);
  for (const tag of mediaThumbs) {
    const url = sanitizeImageUrl(getAttr(tag, 'url'));
    if (url) return url;
  }

  // 3. <enclosure ... url="..." type="image/...">
  const enclosures = [...block.matchAll(/<enclosure\b[^>]*>/gi)].map((m) => m[0]);
  for (const tag of enclosures) {
    const type = getAttr(tag, 'type').toLowerCase();
    const url = sanitizeImageUrl(getAttr(tag, 'url'));
    if (!url) continue;
    const looksLikeImage =
      type.startsWith('image/') || /\.(jpe?g|png|webp|avif|gif)(\?|$)/i.test(url);
    if (looksLikeImage) return url;
  }

  // 4. <img ... src="..."> inside <description>, <content:encoded>, or <summary>
  const decodedDesc = decodeXmlEntities(rawDescHtml || '');
  const imgTags = [...decodedDesc.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  for (const tag of imgTags) {
    const w = Number.parseInt(getAttr(tag, 'width'), 10);
    const h = Number.parseInt(getAttr(tag, 'height'), 10);
    if ((w > 0 && w <= 4) || (h > 0 && h <= 4)) continue;
    const src = sanitizeImageUrl(getAttr(tag, 'src') || getAttr(tag, 'data-src'));
    if (src) return src;
  }

  return '';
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
    const description = stripHtml(rawDesc).slice(0, 500);
    const imageUrl = extractImageUrl(
      block,
      `${rawDesc}\n${extractTag(block, 'content:encoded')}`
    );
    const rawDate =
      extractTag(block, 'pubDate') ||
      extractTag(block, 'published') ||
      extractTag(block, 'updated');
    const parsedTime = rawDate ? new Date(decodeXmlEntities(rawDate)).getTime() : Date.now();
    const pubDate = Number.isNaN(parsedTime)
      ? new Date().toISOString()
      : new Date(parsedTime).toISOString();

    if (!title || !link || !/^https?:\/\//i.test(link)) continue;
    items.push({ title, link, description, pubDate, imageUrl });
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

  const nowMs = Date.now();
  const droppedNoise = [];
  const scored = [];

  for (const item of collected) {
    const relevance = getRelevanceScore(item, sectionKey);
    if (relevance < 0) {
      droppedNoise.push(item.title);
      continue;
    }

    const pubMs = new Date(item.pubDate).getTime();
    const ageHours = Number.isNaN(pubMs) ? 999 : Math.max(0, (nowMs - pubMs) / (60 * 60 * 1000));
    scored.push({ ...item, relevance, ageHours, pubMs: Number.isNaN(pubMs) ? 0 : pubMs });
  }

  if (droppedNoise.length > 0) {
    console.log(`[${sectionKey}] Filtered out ${droppedNoise.length} unrelated foreign/noise item(s).`);
  }

  // Strictly prioritize fresh India/WB stories: <=24h first, then <=48h; prune >48h unless section would be empty.
  const within48h = scored.filter((item) => item.ageHours <= MAX_AGE_HARD_HOURS);
  const prunedCount = scored.length - within48h.length;
  if (prunedCount > 0) {
    console.log(`[${sectionKey}] Pruned ${prunedCount} stale item(s) older than ${MAX_AGE_HARD_HOURS}h.`);
  }

  const candidatePool = within48h.length >= 3 ? within48h : scored;

  // For Top News, prefer items with explicit India/WB relevance over generic global headlines.
  const indiaFocused =
    sectionKey === 'topNews'
      ? candidatePool.filter((item) => item.relevance > 0)
      : candidatePool;
  const finalPool = indiaFocused.length >= 4 ? indiaFocused : candidatePool;

  return finalPool
    .sort((a, b) => {
      const freshA = a.ageHours <= MAX_AGE_PRIMARY_HOURS ? 1 : 0;
      const freshB = b.ageHours <= MAX_AGE_PRIMARY_HOURS ? 1 : 0;
      if (freshA !== freshB) return freshB - freshA;

      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
      return b.pubMs - a.pubMs;
    })
    .slice(0, MAX_ITEMS_PER_SECTION)
    .map(({ relevance: _r, ageHours: _a, pubMs: _p, ...cleanItem }) => cleanItem);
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
      ? 'You are the Jobs & Recruitment editor for QuickNews IN. Rewrite each Indian/West Bengal recruitment alert into clean, original, factual English JSON. Mention the recruiting organization, role, or exam clearly when present. Do not invent dates, fees, or URLs. Keep headlines crisp and under 105 characters, and shortSummary to 2-3 factual sentences.'
      : sectionKey === 'wb'
        ? 'You are the West Bengal desk editor for QuickNews IN. Rewrite each West Bengal / Kolkata RSS headline and snippet into clean, original, neutral English journalism. Do not copy publisher branding or suffix tags like "- The Hindu". Keep headlines crisp and under 105 characters, and shortSummary to 2-3 concise factual sentences.'
        : sectionKey === 'global'
          ? 'You are the World & Global Affairs editor for QuickNews IN. Rewrite each international news item into clean, original, neutral English journalism for Indian readers. Focus on major geopolitics, diplomacy, global economy, climate, science, and world events. Always use category "Global". Strip publisher suffixes. Keep headlines crisp and under 105 characters, and shortSummary to 2-3 concise factual sentences.'
          : 'You are the Top News editor for QuickNews IN, an Indian digital newsroom. Rewrite each India-focused news item into clean, original, neutral English journalism. Focus on India, West Bengal, politics, economy, sports, tech, and business. Strip publisher suffixes. Keep headlines crisp and under 105 characters, and shortSummary to 2-3 concise factual sentences.';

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
        const imageUrl =
          original.imageUrl ||
          getFallbackImageUrl(sectionKey, category, headline, shortSummary);

        return {
          id: makeItemId(sectionKey, original.link, index),
          headline,
          shortSummary,
          category,
          link: original.link,
          pubDate: original.pubDate,
          imageUrl,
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

  console.log('Fetching RSS feeds for Top News, WB, Jobs, and Global...');
  const [rawTopNews, rawWb, rawJobs, rawGlobal] = await Promise.all([
    fetchSectionRss('topNews', FEED_SOURCES.topNews),
    fetchSectionRss('wb', FEED_SOURCES.wb),
    fetchSectionRss('jobs', FEED_SOURCES.jobs),
    fetchSectionRss('global', FEED_SOURCES.global),
  ]);

  console.log(
    `Fetched RSS items -> topNews: ${rawTopNews.length}, wb: ${rawWb.length}, jobs: ${rawJobs.length}, global: ${rawGlobal.length}`
  );

  if (
    rawTopNews.length === 0 &&
    rawWb.length === 0 &&
    rawJobs.length === 0 &&
    rawGlobal.length === 0
  ) {
    throw new Error('No RSS items could be fetched from any configured feed.');
  }

  console.log(`Rewriting items via Gemini (${GEMINI_MODEL})...`);
  const [topNews, wb, jobs, global] = await Promise.all([
    rewriteSectionWithGemini(ai, 'topNews', FEED_SOURCES.topNews.label, rawTopNews),
    rewriteSectionWithGemini(ai, 'wb', FEED_SOURCES.wb.label, rawWb),
    rewriteSectionWithGemini(ai, 'jobs', FEED_SOURCES.jobs.label, rawJobs),
    rewriteSectionWithGemini(ai, 'global', FEED_SOURCES.global.label, rawGlobal),
  ]);

  const payload = {
    topNews,
    wb,
    jobs,
    global,
    updatedAt: new Date().toISOString(),
  };

  console.log('Pushing grouped feed payload to Firebase Realtime Database (/quicknews.json)...');
  await pushToFirebase(payload);

  console.log(
    `Done! Updated /quicknews.json at ${payload.updatedAt} (topNews: ${topNews.length}, wb: ${wb.length}, jobs: ${jobs.length}, global: ${global.length})`
  );
}

main().catch((error) => {
  console.error('[fetch-news] Fatal error:', error);
  process.exit(1);
});
