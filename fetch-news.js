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
 *     topNews:       Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     wb:            Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     jobs:          Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     global:        Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     tech:          Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     entertainment: Array<{ id, headline, shortSummary, category, link, pubDate, imageUrl }>,
 *     updatedAt:     string (ISO 8601)
 *   }
 */

import crypto from 'node:crypto';

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const RAW_FIREBASE_URL = (process.env.FIREBASE_DATABASE_URL || '').trim();
const FIREBASE_DATABASE_URL = RAW_FIREBASE_URL
  .replace(/\/quicknews\.json(?:\?.*)?$/i, '')
  .replace(/\/+$/, '');
const FIREBASE_DATABASE_SECRET = (process.env.FIREBASE_DATABASE_SECRET || '').trim();
const SITE_URL = (process.env.SITE_URL || '').trim().replace(/\/+$/, '');

const MAX_ITEMS_PER_SECTION = 12;
const MAX_AGE_PRIMARY_HOURS = 24;
const MAX_AGE_HARD_HOURS = 48;
const REQUEST_TIMEOUT_MS = 15_000;
const GEMINI_TIMEOUT_MS = 20_000;
const GEMINI_PACE_DELAY_MS = 1_500;
const TOTAL_BUDGET_MS = 120_000;
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-helium').trim();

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
  tech: {
    label: 'Tech',
    urls: [
      'https://www.thehindu.com/sci-tech/technology/feeder/default.rss',
      'https://timesofindia.indiatimes.com/rssfeeds/66949542.cms',
      'https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-IN&gl=IN&ceid=IN:en',
    ],
  },
  entertainment: {
    label: 'Entertainment',
    urls: [
      'https://www.thehindu.com/entertainment/feeder/default.rss',
      'https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms',
      'https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-IN&gl=IN&ceid=IN:en',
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

  if (sectionKey === 'global' || sectionKey === 'tech') {
    let globalScore = 0;
    for (const kw of GLOBAL_WORLD_KEYWORDS) {
      if (text.includes(kw)) globalScore += 2;
    }
    if (sectionKey === 'tech' && /\b(ai|tech|chip|isro|space|app|smartphone|cyber|cloud|software|google|apple|microsoft|openai|nvidia|robot|drone|quantum|5g)\b/i.test(text)) {
      globalScore += 3;
    }
    if (isForeignNoise && globalScore < 2) {
      return -100; // Drop tabloid celebrity gossip and petty local county stories.
    }
    if (isForeignNoise) {
      globalScore -= 4;
    }
    return globalScore;
  }

  if (sectionKey === 'entertainment') {
    let entScore = 0;
    if (/\b(bollywood|tollywood|kolkata|bengali|india|indian|hindi|tamil|telugu|malayalam|kannada|cinema|movie|film|box office|trailer|ott|netflix|music|song|concert|actor|actress|director|award)\b/i.test(text)) {
      entScore += 3;
    }
    for (const kw of INDIA_WB_KEYWORDS) {
      if (text.includes(kw)) entScore += 1;
    }
    if (isForeignNoise && entScore < 2) {
      return -100;
    }
    return entScore;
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
  topNews: withSiteUrl('/images/top-news.jpg'),
  indiaInfra: withSiteUrl('/images/india-infra.jpg'),
  campus: withSiteUrl('/images/india-campus.jpg'),
  financeDa: withSiteUrl('/images/finance-da.jpg'),
  politicsBriefing: withSiteUrl('/images/politics-briefing.jpg'),
  wbBridge: withSiteUrl('/images/wb.jpg'),
  wbStreet: withSiteUrl('/images/wb-street.jpg'),
  wbRiverside: withSiteUrl('/images/wb-riverside.jpg'),
  wbNorth: withSiteUrl('/images/wb-north.jpg'),
  jobsStudy: withSiteUrl('/images/jobs-study.jpg'),
  jobsGovt: withSiteUrl('/images/jobs-govt.jpg'),
  jobsOffice: withSiteUrl('/images/jobs-office.jpg'),
  metroRail: withSiteUrl('/images/metro-rail.jpg'),
  tech: withSiteUrl('/images/tech.jpg'),
  techAi: withSiteUrl('/images/tech-ai.jpg'),
  sports: withSiteUrl('/images/sports.jpg'),
  business: withSiteUrl('/images/business.jpg'),
  entertainment: withSiteUrl('/images/entertainment.jpg'),
  global: withSiteUrl('/images/global.jpg'),
  globalSummit: withSiteUrl('/images/global-summit.jpg'),
  globalTrade: withSiteUrl('/images/global-trade.jpg'),
};

const MASTER_FALLBACK_POOL = [
  CATEGORY_FALLBACK_IMAGES.topNews,
  CATEGORY_FALLBACK_IMAGES.wbStreet,
  CATEGORY_FALLBACK_IMAGES.jobsStudy,
  CATEGORY_FALLBACK_IMAGES.indiaInfra,
  CATEGORY_FALLBACK_IMAGES.financeDa,
  CATEGORY_FALLBACK_IMAGES.globalSummit,
  CATEGORY_FALLBACK_IMAGES.politicsBriefing,
  CATEGORY_FALLBACK_IMAGES.wbRiverside,
  CATEGORY_FALLBACK_IMAGES.jobsGovt,
  CATEGORY_FALLBACK_IMAGES.techAi,
  CATEGORY_FALLBACK_IMAGES.business,
  CATEGORY_FALLBACK_IMAGES.globalTrade,
  CATEGORY_FALLBACK_IMAGES.campus,
  CATEGORY_FALLBACK_IMAGES.wbBridge,
  CATEGORY_FALLBACK_IMAGES.jobsOffice,
  CATEGORY_FALLBACK_IMAGES.tech,
  CATEGORY_FALLBACK_IMAGES.sports,
  CATEGORY_FALLBACK_IMAGES.wbNorth,
  CATEGORY_FALLBACK_IMAGES.entertainment,
  CATEGORY_FALLBACK_IMAGES.metroRail,
  CATEGORY_FALLBACK_IMAGES.global,
];

const IMG_RAIL_RX = /\b(railways?|rrb|irctc|metro|train|vande bharat|loco|alp|station|tram|bus route)\b/i;
const IMG_INFRA_RX = /\b(airport|aviation|flight|expressway|highway|flyover|infrastructure|port|terminal|bengaluru|bangalore|chennai|hyderabad|smart city|traffic|urban)\b/i;
const IMG_DA_FINANCE_RX = /\b(da\b|dearness allowance|pay commission|pension|salary hike|treasury|budget|allowance|arrears?|subsidy|refund|tax|gst|income tax|rupee|rbi|inflation|epfo|savings|interest rate|fiscal)\b/i;
const IMG_EXAM_RX = /\b(upsc|ssc|wbpsc|exam|calendar|syllabus|cut ?off|admit card|result|rank|neet|jee|study|student|aspirant|scholarship|cbt|merit|board exam)\b/i;
const IMG_CAMPUS_RX = /\b(university|college|school|campus|professor|faculty|admission|convocation|academic|teacher|tet\b|education|iit|iim|aiims|jadavpur|presidency|calcutta university)\b/i;
const IMG_OFFICE_RX = /\b(bank|banking|ibps|sbi|clerk|officer|corporate|it job|software|engineer|manager|walk-in|hiring|private|career|startup|internship)\b/i;
const IMG_POLITICS_RX = /\b(press|briefing|statement|accuses|alleges|speech|rally|debate|parliament|lok sabha|rajya sabha|assembly|cabinet|minister|modi|mamata|amit shah|rahul gandhi|bjp|tmc|congress|election|poll|voter|sir\b)\b/i;
const IMG_GOVT_RX = /\b(govt|government|ministry|secretariat|nabanna|supreme court|high court|court|judge|commission|psu|police|welfare|scheme|notification|vacancy|recruitment|defence)\b/i;
const IMG_NORTH_BENGAL_RX = /\b(north bengal|siliguri|darjeeling|jalpaiguri|malda|cooch behar|alipurduar|kalimpong|bagdogra|hills?)\b/i;
const IMG_BRIDGE_RX = /\b(howrah bridge|vidyasagar|bridge)\b/i;
const IMG_RIVER_RX = /\b(hooghly|river|ghat|ferry|ganga|prinsep|riverside|morning|weather|mist|winter|fog|monsoon|rain|culture|book|poetry|heritage)\b/i;
const IMG_TECH_AI_RX = /\b(ai\b|artificial intelligence|data cent(?:er|re)|server|cloud|chip|semiconductor|openai|nvidia|google|microsoft|meta|cyber|quantum|software|laptop)\b/i;
const IMG_TECH_RX = /\b(tech|technology|isro|space|rocket|satellite|gadget|smartphone|iphone|android|drone|robot|5g|6g|digital|startup|telecom|science)\b/i;
const IMG_SPORTS_RX = /\b(cricket|ipl|bcci|football|soccer|mohun bagan|east bengal|fifa|olympic|badminton|tennis|hockey|match|stadium|world cup|t20|odi|test series|kohli|rohit|bumrah|dhoni|medal|athlete|sport|wpl|ranji)\b/i;
const IMG_BUSINESS_RX = /\b(sensex|nifty|stock market|equity|share price|ipo|gdp|economy|economic|revenue|profit|export|import|tariff|oil|gold|crude|crore|billion|investment|finance|business|trade deal)\b/i;
const IMG_TRADE_ENERGY_RX = /\b(trade|port|shipping|container|cargo|solar|energy|renewable|climate|export|import|supply chain|oil|gas|tariff|logistics)\b/i;
const IMG_ENTERTAINMENT_RX = /\b(bollywood|tollywood|hollywood|cinema|movie|film|box office|trailer|actor|actress|director|ott|netflix|prime video|music|song|concert|album|celebrity|entertainment|web series|tv show|singer|theatre|drama|award show|filmfare|oscar)\b/i;
const IMG_DIPLOMACY_RX = /\b(summit|diploma|un\b|united nations|g20|g7|nato|treaty|ceasefire|sanction|putin|xi jinping|trump|biden|president|prime minister|embassy|foreign|bilateral|talks|war|ukraine|russia|china|israel|gaza|iran|taiwan|europe|eu\b)\b/i;

function dedupeUrls(urls) {
  return [...new Set(urls.filter(Boolean))];
}

function inferCategory(sectionKey, aiCategory, headline = '', summary = '') {
  if (sectionKey === 'wb') return 'WB';
  if (sectionKey === 'jobs') return 'Jobs';
  if (sectionKey === 'global') return 'Global';
  if (sectionKey === 'tech') return 'Tech';
  if (sectionKey === 'entertainment') return 'Entertainment';

  const cleanAi = (aiCategory || '').trim();
  if (cleanAi && cleanAi.toLowerCase() !== 'top news') {
    return cleanAi;
  }

  const text = `${headline} ${summary}`;
  if (IMG_TECH_AI_RX.test(text) || IMG_TECH_RX.test(text)) return 'Tech';
  if (IMG_ENTERTAINMENT_RX.test(text)) return 'Entertainment';
  if (IMG_SPORTS_RX.test(text)) return 'Sports';
  if (IMG_BUSINESS_RX.test(text) || IMG_DA_FINANCE_RX.test(text)) return 'Business';
  if (IMG_POLITICS_RX.test(text)) return 'Politics';
  return 'Top News';
}

function getFallbackImagePool(sectionKey, category, headline = '', summary = '') {
  const lower = `${category || ''} ${headline} ${summary}`.toLowerCase();

  if (sectionKey === 'jobs' || /\b(job|recruit)\b/i.test(category || '')) {
    const pool = [];
    if (IMG_RAIL_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.metroRail);
    if (IMG_DA_FINANCE_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.financeDa);
    if (IMG_CAMPUS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.campus);
    if (IMG_EXAM_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.jobsStudy);
    if (IMG_OFFICE_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.jobsOffice);
    if (IMG_GOVT_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.jobsGovt);
    pool.push(
      CATEGORY_FALLBACK_IMAGES.jobsStudy,
      CATEGORY_FALLBACK_IMAGES.jobsGovt,
      CATEGORY_FALLBACK_IMAGES.campus,
      CATEGORY_FALLBACK_IMAGES.jobsOffice,
      CATEGORY_FALLBACK_IMAGES.financeDa,
      CATEGORY_FALLBACK_IMAGES.politicsBriefing,
      CATEGORY_FALLBACK_IMAGES.topNews,
      CATEGORY_FALLBACK_IMAGES.indiaInfra
    );
    return dedupeUrls(pool);
  }

  if (sectionKey === 'wb' || lower.includes('west bengal')) {
    const pool = [];
    if (IMG_NORTH_BENGAL_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.wbNorth);
    if (IMG_DA_FINANCE_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.financeDa);
    if (IMG_BRIDGE_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.wbBridge);
    if (IMG_RIVER_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.wbRiverside);
    if (IMG_CAMPUS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.campus);
    if (IMG_RAIL_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.metroRail);
    if (IMG_POLITICS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.politicsBriefing);
    if (IMG_GOVT_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.jobsGovt);
    if (IMG_SPORTS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.sports);
    if (IMG_ENTERTAINMENT_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.entertainment);
    if (IMG_TECH_AI_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.techAi);
    if (IMG_TECH_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.tech);
    if (IMG_BUSINESS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.business);
    if (IMG_INFRA_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.indiaInfra);
    pool.push(
      CATEGORY_FALLBACK_IMAGES.wbStreet,
      CATEGORY_FALLBACK_IMAGES.wbRiverside,
      CATEGORY_FALLBACK_IMAGES.wbBridge,
      CATEGORY_FALLBACK_IMAGES.wbNorth,
      CATEGORY_FALLBACK_IMAGES.campus,
      CATEGORY_FALLBACK_IMAGES.jobsGovt,
      CATEGORY_FALLBACK_IMAGES.politicsBriefing,
      CATEGORY_FALLBACK_IMAGES.financeDa,
      CATEGORY_FALLBACK_IMAGES.topNews,
      CATEGORY_FALLBACK_IMAGES.indiaInfra
    );
    return dedupeUrls(pool);
  }

  if (sectionKey === 'global') {
    const pool = [];
    if (IMG_TRADE_ENERGY_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.globalTrade);
    if (IMG_DIPLOMACY_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.globalSummit);
    if (IMG_DA_FINANCE_RX.test(lower) || IMG_BUSINESS_RX.test(lower)) {
      pool.push(CATEGORY_FALLBACK_IMAGES.financeDa, CATEGORY_FALLBACK_IMAGES.business);
    }
    if (IMG_TECH_AI_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.techAi);
    if (IMG_TECH_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.tech);
    if (IMG_INFRA_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.indiaInfra);
    pool.push(
      CATEGORY_FALLBACK_IMAGES.globalSummit,
      CATEGORY_FALLBACK_IMAGES.globalTrade,
      CATEGORY_FALLBACK_IMAGES.global,
      CATEGORY_FALLBACK_IMAGES.politicsBriefing,
      CATEGORY_FALLBACK_IMAGES.techAi,
      CATEGORY_FALLBACK_IMAGES.business,
      CATEGORY_FALLBACK_IMAGES.indiaInfra,
      CATEGORY_FALLBACK_IMAGES.jobsGovt
    );
    return dedupeUrls(pool);
  }

  if (sectionKey === 'tech' || /tech|ai|isro|cyber/i.test(category || '')) {
    const pool = [];
    if (IMG_TECH_AI_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.techAi);
    if (IMG_TECH_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.tech);
    pool.push(
      CATEGORY_FALLBACK_IMAGES.techAi,
      CATEGORY_FALLBACK_IMAGES.tech,
      CATEGORY_FALLBACK_IMAGES.jobsOffice,
      CATEGORY_FALLBACK_IMAGES.globalTrade,
      CATEGORY_FALLBACK_IMAGES.indiaInfra,
      CATEGORY_FALLBACK_IMAGES.campus,
      CATEGORY_FALLBACK_IMAGES.global
    );
    return dedupeUrls(pool);
  }

  if (sectionKey === 'entertainment' || /entertain|cinema|bollywood|film/i.test(category || '')) {
    return dedupeUrls([
      CATEGORY_FALLBACK_IMAGES.entertainment,
      CATEGORY_FALLBACK_IMAGES.wbRiverside,
      CATEGORY_FALLBACK_IMAGES.wbStreet,
      CATEGORY_FALLBACK_IMAGES.campus,
      CATEGORY_FALLBACK_IMAGES.indiaInfra,
      CATEGORY_FALLBACK_IMAGES.global,
      CATEGORY_FALLBACK_IMAGES.topNews,
    ]);
  }

  const pool = [];
  if (IMG_DA_FINANCE_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.financeDa);
  if (IMG_TECH_AI_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.techAi);
  if (IMG_TECH_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.tech);
  if (IMG_SPORTS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.sports);
  if (IMG_ENTERTAINMENT_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.entertainment);
  if (IMG_RAIL_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.metroRail);
  if (IMG_INFRA_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.indiaInfra);
  if (IMG_TRADE_ENERGY_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.globalTrade);
  if (IMG_BUSINESS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.business);
  if (IMG_NORTH_BENGAL_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.wbNorth);
  if (lower.includes('kolkata') || lower.includes('west bengal')) {
    pool.push(
      CATEGORY_FALLBACK_IMAGES.wbStreet,
      CATEGORY_FALLBACK_IMAGES.wbRiverside,
      CATEGORY_FALLBACK_IMAGES.wbBridge
    );
  }
  if (IMG_CAMPUS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.campus);
  if (IMG_EXAM_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.jobsStudy);
  if (IMG_POLITICS_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.politicsBriefing);
  if (IMG_GOVT_RX.test(lower)) pool.push(CATEGORY_FALLBACK_IMAGES.jobsGovt, CATEGORY_FALLBACK_IMAGES.topNews);
  pool.push(
    CATEGORY_FALLBACK_IMAGES.indiaInfra,
    CATEGORY_FALLBACK_IMAGES.topNews,
    CATEGORY_FALLBACK_IMAGES.politicsBriefing,
    CATEGORY_FALLBACK_IMAGES.jobsGovt,
    CATEGORY_FALLBACK_IMAGES.financeDa,
    CATEGORY_FALLBACK_IMAGES.jobsOffice,
    CATEGORY_FALLBACK_IMAGES.campus,
    CATEGORY_FALLBACK_IMAGES.wbStreet,
    CATEGORY_FALLBACK_IMAGES.wbRiverside,
    CATEGORY_FALLBACK_IMAGES.globalTrade
  );
  return dedupeUrls(pool);
}

/**
 * Strict Zero-Repeat Photo Pool Allocator:
 * Tracks `usedImageUrls` across the section so no two stories share the same
 * fallback or duplicate RSS image URL when unique images remain in the pool.
 */
function assignVariedSectionImages(sectionKey, items) {
  const usedImageUrls = new Set();
  const usageCounts = new Map();
  let prevAssignedUrl;

  return items.map((item, idx) => {
    const existing = (item.imageUrl || '').trim();
    const isRealExternal =
      Boolean(existing) &&
      /^https?:\/\//i.test(existing) &&
      !/\/images\/[a-z0-9_-]+\.jpg(?:[?#].*)?$/i.test(existing);

    if (isRealExternal && !usedImageUrls.has(existing)) {
      usedImageUrls.add(existing);
      usageCounts.set(existing, (usageCounts.get(existing) || 0) + 1);
      prevAssignedUrl = existing;
      return item;
    }

    const pool = getFallbackImagePool(sectionKey, item.category, item.headline, item.shortSummary);
    let chosen = pool.find((u) => !usedImageUrls.has(u));
    if (!chosen) {
      chosen = MASTER_FALLBACK_POOL.find((u) => !usedImageUrls.has(u));
    }
    if (!chosen) {
      const ordered = dedupeUrls([...pool, ...MASTER_FALLBACK_POOL]).filter(
        (u) => u !== prevAssignedUrl
      );
      const candidates = ordered.length > 0 ? ordered : MASTER_FALLBACK_POOL;
      let bestUrl = candidates[idx % candidates.length];
      let bestCount = Number.POSITIVE_INFINITY;
      for (const candidate of candidates) {
        const count = usageCounts.get(candidate) || 0;
        if (count < bestCount) {
          bestCount = count;
          bestUrl = candidate;
        }
      }
      chosen = bestUrl;
    }

    usedImageUrls.add(chosen);
    usageCounts.set(chosen, (usageCounts.get(chosen) || 0) + 1);
    prevAssignedUrl = chosen;
    return { ...item, imageUrl: chosen };
  });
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

const JOBS_RESPONSE_SCHEMA = {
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
        description: 'Clean, original, crisp English recruitment headline (under 110 characters).',
      },
      shortSummary: {
        type: 'string',
        description: 'Original 2-3 sentence factual English recruitment summary.',
      },
      category: {
        type: 'string',
        description: 'Concise job category label (e.g., Govt/PSU, Field & Ops, Private, Banking, Railways, Defence).',
      },
      organization: {
        type: ['string', 'null'],
        description: 'Recruiting organization name if explicitly stated, otherwise null.',
      },
      pdfUrl: {
        type: ['string', 'null'],
        description: 'Direct HTTPS URL to the official notification PDF ONLY if explicitly stated in the source; otherwise null.',
      },
      officialApplyUrl: {
        type: ['string', 'null'],
        description: 'Official recruitment portal HTTPS URL (e.g. wbpsc.gov.in, ssc.gov.in) ONLY if explicitly stated; otherwise null.',
      },
      applicationStartDate: {
        type: ['string', 'null'],
        description: 'Application start date (YYYY-MM-DD or explicit text) if stated; otherwise null.',
      },
      applicationEndDate: {
        type: ['string', 'null'],
        description: 'Application last/end date (YYYY-MM-DD or explicit text) if stated; otherwise null.',
      },
      vacancies: {
        type: 'object',
        properties: {
          totalCount: {
            type: ['integer', 'null'],
            description: 'Total vacancy count integer if explicitly stated; otherwise null.',
          },
          postWise: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                postName: { type: 'string' },
                count: { type: 'integer' },
              },
              required: ['postName', 'count'],
            },
          },
        },
        required: ['totalCount', 'postWise'],
      },
      educationQualification: {
        type: ['string', 'null'],
        description: 'Required educational qualification if explicitly stated; otherwise null.',
      },
      experienceCriteria: {
        type: ['string', 'null'],
        description: 'Experience criteria if explicitly stated; otherwise null.',
      },
    },
    required: [
      'index',
      'headline',
      'shortSummary',
      'category',
      'pdfUrl',
      'officialApplyUrl',
      'applicationStartDate',
      'applicationEndDate',
      'vacancies',
      'educationQualification',
      'experienceCriteria',
    ],
  },
};

function sanitizeNullableString(val) {
  if (typeof val !== 'string') return null;
  const cleaned = stripHtml(val);
  if (!cleaned || cleaned.toLowerCase() === 'null' || cleaned.toLowerCase() === 'n/a') {
    return null;
  }
  return cleaned;
}

function sanitizeNullableHttpUrl(val) {
  if (typeof val !== 'string') return null;
  const trimmed = decodeXmlEntities(val).trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function normalizeJobVacanciesPayload(raw) {
  if (!raw || typeof raw !== 'object') {
    return { totalCount: null, postWise: [] };
  }
  const totalCount =
    typeof raw.totalCount === 'number' && Number.isFinite(raw.totalCount) && raw.totalCount >= 0
      ? Math.floor(raw.totalCount)
      : null;
  const postWise = Array.isArray(raw.postWise)
    ? raw.postWise
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          postName: stripHtml(String(item.postName || '')),
          count:
            typeof item.count === 'number' && Number.isFinite(item.count) && item.count >= 0
              ? Math.floor(item.count)
              : 0,
        }))
        .filter((item) => item.postName.length > 0 && item.count > 0)
    : [];
  return { totalCount, postWise };
}

function emptyJobStructuredFields() {
  return {
    organization: null,
    pdfUrl: null,
    officialApplyUrl: null,
    applicationStartDate: null,
    applicationEndDate: null,
    vacancies: { totalCount: null, postWise: [] },
    educationQualification: null,
    experienceCriteria: null,
  };
}

function logWarning(message) {
  console.warn(`::warning::${message}`);
}

function logError(message) {
  console.error(`::error::${message}`);
}

function validateEnv() {
  const issues = [];

  if (!FIREBASE_DATABASE_URL) {
    issues.push('FIREBASE_DATABASE_URL is not set.');
  } else if (!/^https:\/\/[^\s]+$/i.test(FIREBASE_DATABASE_URL)) {
    issues.push(
      `FIREBASE_DATABASE_URL must be a valid https:// URL (received "${FIREBASE_DATABASE_URL.slice(0, 60)}").`
    );
  }

  if (!FIREBASE_DATABASE_SECRET) {
    logWarning(
      'FIREBASE_DATABASE_SECRET is not set. Add it under Settings -> Secrets and variables -> Actions if your Firebase RTDB rules require auth.'
    );
  }

  if (!GEMINI_API_KEY) {
    logWarning(
      'GEMINI_API_KEY is not set. Falling back to sanitized RSS headlines and summaries without AI rewriting.'
    );
  }

  return {
    canPushToFirebase: issues.length === 0,
    hasGeminiKey: Boolean(GEMINI_API_KEY),
    issues,
  };
}

function buildFirebaseEndpoint() {
  const authQuery = FIREBASE_DATABASE_SECRET
    ? `?auth=${encodeURIComponent(FIREBASE_DATABASE_SECRET)}`
    : '';
  return `${FIREBASE_DATABASE_URL}/quicknews.json${authQuery}`;
}

async function createGeminiClient() {
  if (!GEMINI_API_KEY) return null;
  try {
    const { GoogleGenAI } = await import('@google/genai');
    return new GoogleGenAI({
      apiKey: GEMINI_API_KEY,
      httpOptions: {
        timeout: GEMINI_TIMEOUT_MS,
        retryOptions: { attempts: 1 },
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  } catch (error) {
    logWarning(`Could not load @google/genai SDK (${error.message}). Using sanitized RSS fallback.`);
    return null;
  }
}

function isRateLimitError(error) {
  if (!error) return false;
  if (error.status === 429 || error.code === 429) return true;
  const text = `${error.message || ''} ${error.statusText || ''} ${error.error?.message || ''}`;
  return /\b429\b|rate\s*limit|resource_exhausted|too\s+many\s+requests|quota/i.test(text);
}

async function runWithTimeout(promiseFactory, timeoutMs, label) {
  const controller = new AbortController();
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promiseFactory(controller.signal), timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

const NAMED_HTML_ENTITIES = {
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  zwnj: '',
  zwj: '',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: "'",
  lsquo: "'",
  sbquo: "'",
  rdquo: '"',
  ldquo: '"',
  bdquo: '"',
  ndash: '–',
  mdash: '—',
  minus: '−',
  hellip: '…',
  bull: '•',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  rupee: '₹',
  euro: '€',
  pound: '£',
  deg: '°',
  times: '×',
  divide: '÷',
};

function decodeXmlEntities(text) {
  if (!text || typeof text !== 'string') return '';
  let current = text;
  // Multi-pass decode clears double-encoded RSS entities like &amp;nbsp; or &amp;quot;.
  for (let pass = 0; pass < 3; pass += 1) {
    const next = current
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (full, name) => {
        const mapped = NAMED_HTML_ENTITIES[name.toLowerCase()];
        return mapped !== undefined ? mapped : full;
      })
      .replace(/&#(\d+);/g, (full, codeStr) => {
        const code = Number.parseInt(codeStr, 10);
        if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return full;
        try {
          return String.fromCodePoint(code);
        } catch {
          return full;
        }
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (full, hexStr) => {
        const code = Number.parseInt(hexStr, 16);
        if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return full;
        try {
          return String.fromCodePoint(code);
        } catch {
          return full;
        }
      });
    if (next === current) break;
    current = next;
  }
  return current;
}

function stripHtml(text) {
  return decodeXmlEntities(text)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanRssSummary(rawDesc, cleanHeadline) {
  let summary = stripHtml(rawDesc).replace(/\s*[-–—|·]\s*$/, '').trim();
  if (!summary) return '';
  if (cleanHeadline) {
    const normH = cleanHeadline.toLowerCase().replace(/\s+/g, ' ').trim();
    const normS = summary.toLowerCase().replace(/\s+/g, ' ').trim();
    if (normS === normH) return '';
    if (normS.startsWith(normH)) {
      const rest = summary.slice(cleanHeadline.length).replace(/^[-–—|·:,]+\s*/, '').trim();
      if (!rest || rest.length <= 42) return '';
      if (rest.length > 50) return rest;
    }
  }
  return summary;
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
    const description = cleanRssSummary(rawDesc, title).slice(0, 500);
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

function buildSanitizedRssItems(sectionKey, defaultCategory, rawItems) {
  const mapped = rawItems.map((original, index) => {
    const cleanTitle = stripHtml(original.title);
    const fallbackHeadline = cleanTitle.replace(/\s+-\s+[^-]+$/, '').trim() || cleanTitle;
    const shortSummary = cleanRssSummary(original.description, fallbackHeadline);
    const category = inferCategory(sectionKey, defaultCategory, fallbackHeadline, shortSummary);

    return {
      id: makeItemId(sectionKey, original.link, index),
      headline: fallbackHeadline,
      shortSummary,
      category,
      link: original.link,
      pubDate: original.pubDate,
      imageUrl: original.imageUrl || '',
      ...(sectionKey === 'jobs' ? emptyJobStructuredFields() : {}),
    };
  });
  return assignVariedSectionImages(sectionKey, mapped);
}

async function rewriteSectionWithGemini(
  ai,
  sectionKey,
  defaultCategory,
  rawItems,
  geminiState,
  remainingBudgetMs
) {
  if (rawItems.length === 0) return [];
  if (!ai) {
    console.log(`[${sectionKey}] Using sanitized RSS items (no Gemini client configured).`);
    return buildSanitizedRssItems(sectionKey, defaultCategory, rawItems);
  }
  if (geminiState.rateLimited) {
    console.log(`[${sectionKey}] Skipping Gemini (429 rate limit active); using sanitized RSS items.`);
    return buildSanitizedRssItems(sectionKey, defaultCategory, rawItems);
  }
  if (remainingBudgetMs <= 5_000) {
    logWarning(`[${sectionKey}] Runtime budget nearly exhausted; using sanitized RSS items.`);
    return buildSanitizedRssItems(sectionKey, defaultCategory, rawItems);
  }

  const compactInput = rawItems.map((item, index) => ({
    index,
    title: item.title,
    snippet: item.description,
  }));

  const systemInstruction =
    sectionKey === 'jobs'
      ? 'You are the Jobs & Recruitment editor for QuickNews IN. Rewrite each Indian/West Bengal recruitment alert into clean, original, factual English JSON and extract structured fields (organization, pdfUrl, officialApplyUrl, applicationStartDate, applicationEndDate, vacancies { totalCount, postWise }, educationQualification, experienceCriteria). CRITICAL: Use null for any missing field and empty array [] for postWise when unknown — NEVER guess, fabricate, or invent PDF links, official URLs, dates, or vacancy counts. Keep headlines crisp and under 105 characters, and shortSummary to 2-3 factual sentences.'
      : sectionKey === 'wb'
        ? 'You are the West Bengal desk editor for QuickNews IN. Rewrite each West Bengal / Kolkata RSS headline and snippet into clean, original, neutral English journalism. Do not copy publisher branding or suffix tags like "- The Hindu". Keep headlines crisp and under 105 characters, and shortSummary to 2-3 concise factual sentences.'
        : sectionKey === 'global'
          ? 'You are the World & Global Affairs editor for QuickNews IN. Rewrite each international news item into clean, original, neutral English journalism for Indian readers. Focus on major geopolitics, diplomacy, global economy, climate, science, and world events. Always use category "Global". Strip publisher suffixes. Keep headlines crisp and under 105 characters, and shortSummary to 2-3 concise factual sentences.'
          : 'You are the Top News editor for QuickNews IN, an Indian digital newsroom. Rewrite each India-focused news item into clean, original, neutral English journalism. Focus on India, West Bengal, politics, economy, sports, tech, and business. Strip publisher suffixes. Keep headlines crisp and under 105 characters, and shortSummary to 2-3 concise factual sentences.';

  const callTimeoutMs = Math.min(GEMINI_TIMEOUT_MS, Math.max(5_000, remainingBudgetMs));

  try {
    // Single fast attempt with strict timeout — never hang or retry on 429 rate limits.
    const interaction = await runWithTimeout(
      (signal) =>
        ai.interactions.create(
          {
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
              schema: sectionKey === 'jobs' ? JOBS_RESPONSE_SCHEMA : RESPONSE_SCHEMA,
            },
          },
          { signal, maxRetries: 0, timeout: callTimeoutMs }
        ),
      callTimeoutMs,
      `[${sectionKey}] Gemini request`
    );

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

    console.log(`[${sectionKey}] Rewrote ${rawItems.length} item(s) via Gemini.`);
    const mapped = rawItems.map((original, index) => {
      const aiEntry = byIndex.get(index);
      const cleanTitle = stripHtml(original.title);
      const fallbackHeadline = cleanTitle.replace(/\s+-\s+[^-]+$/, '').trim() || cleanTitle;
      const headline =
        typeof aiEntry?.headline === 'string' && aiEntry.headline.trim().length > 5
          ? stripHtml(aiEntry.headline)
          : fallbackHeadline;
      const shortSummary =
        typeof aiEntry?.shortSummary === 'string' && aiEntry.shortSummary.trim().length > 10
          ? cleanRssSummary(aiEntry.shortSummary, headline)
          : cleanRssSummary(original.description, headline);
      const rawCat =
        typeof aiEntry?.category === 'string' && aiEntry.category.trim().length > 1
          ? stripHtml(aiEntry.category)
          : defaultCategory;
      const category = inferCategory(sectionKey, rawCat, headline, shortSummary);

      const jobExtras =
        sectionKey === 'jobs'
          ? {
              organization: sanitizeNullableString(aiEntry?.organization),
              pdfUrl: sanitizeNullableHttpUrl(aiEntry?.pdfUrl),
              officialApplyUrl: sanitizeNullableHttpUrl(aiEntry?.officialApplyUrl),
              applicationStartDate: sanitizeNullableString(aiEntry?.applicationStartDate),
              applicationEndDate: sanitizeNullableString(aiEntry?.applicationEndDate),
              vacancies: normalizeJobVacanciesPayload(aiEntry?.vacancies),
              educationQualification: sanitizeNullableString(aiEntry?.educationQualification),
              experienceCriteria: sanitizeNullableString(aiEntry?.experienceCriteria),
            }
          : {};

      return {
        id: makeItemId(sectionKey, original.link, index),
        headline,
        shortSummary,
        category,
        link: original.link,
        pubDate: original.pubDate,
        imageUrl: original.imageUrl || '',
        ...jobExtras,
      };
    });
    return assignVariedSectionImages(sectionKey, mapped);
  } catch (error) {
    if (isRateLimitError(error)) {
      geminiState.rateLimited = true;
      logWarning(
        `[${sectionKey}] Gemini 429 rate limit hit (${error.message}). Immediately falling back to sanitized RSS items and skipping Gemini for remaining sections.`
      );
    } else {
      logWarning(
        `[${sectionKey}] Gemini rewrite skipped (${error?.message || 'unknown error'}). Falling back to sanitized RSS items.`
      );
    }
    return buildSanitizedRssItems(sectionKey, defaultCategory, rawItems);
  }
}

async function fetchExistingFirebasePayload() {
  try {
    const response = await fetchWithTimeout(buildFirebaseEndpoint(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      console.warn(`[firebase] Existing feed read returned HTTP ${response.status}; proceeding without merge.`);
      return null;
    }
    const data = await response.json();
    return data && typeof data === 'object' ? data : null;
  } catch (error) {
    console.warn('[firebase] Could not read existing feed for fallback merge:', error.message);
    return null;
  }
}

async function pushToFirebase(payload) {
  const endpoint = buildFirebaseEndpoint();
  try {
    const response = await fetchWithTimeout(endpoint, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      const hint =
        response.status === 401 || response.status === 403
          ? ' Verify FIREBASE_DATABASE_SECRET and Realtime Database security rules.'
          : response.status === 404
            ? ' Verify FIREBASE_DATABASE_URL points to your RTDB root (https://<project>.firebasedatabase.app).'
            : '';
      logError(
        `Firebase RTDB PUT failed (HTTP ${response.status}): ${errorBody.slice(0, 300)}${hint}`
      );
      return false;
    }

    return true;
  } catch (error) {
    logError(`Firebase RTDB network error: ${error.message}`);
    return false;
  }
}

function getSectionArray(obj, key) {
  const val = obj?.[key];
  if (Array.isArray(val)) return val.filter(Boolean);
  if (val && typeof val === 'object') return Object.values(val).filter(Boolean);
  return [];
}

async function safeFetchSection(sectionKey, config) {
  try {
    return await fetchSectionRss(sectionKey, config);
  } catch (error) {
    logWarning(`[${sectionKey}] Unexpected RSS fetch error: ${error.message}`);
    return [];
  }
}

async function main() {
  const startedAt = Date.now();
  const env = validateEnv();
  if (!env.canPushToFirebase) {
    for (const issue of env.issues) {
      logError(issue);
    }
    logWarning('Skipping Firebase RTDB update because required database configuration is missing or invalid.');
    return;
  }

  const ai = await createGeminiClient();

  console.log('Fetching RSS feeds for Top News, WB, Jobs, Global, Tech, and Entertainment...');
  const [rawTopNews, rawWb, rawJobs, rawGlobal, rawTech, rawEntertainment] = await Promise.all([
    safeFetchSection('topNews', FEED_SOURCES.topNews),
    safeFetchSection('wb', FEED_SOURCES.wb),
    safeFetchSection('jobs', FEED_SOURCES.jobs),
    safeFetchSection('global', FEED_SOURCES.global),
    safeFetchSection('tech', FEED_SOURCES.tech),
    safeFetchSection('entertainment', FEED_SOURCES.entertainment),
  ]);

  console.log(
    `Fetched RSS items -> topNews: ${rawTopNews.length}, wb: ${rawWb.length}, jobs: ${rawJobs.length}, global: ${rawGlobal.length}, tech: ${rawTech.length}, entertainment: ${rawEntertainment.length}`
  );

  if (
    rawTopNews.length === 0 &&
    rawWb.length === 0 &&
    rawJobs.length === 0 &&
    rawGlobal.length === 0 &&
    rawTech.length === 0 &&
    rawEntertainment.length === 0
  ) {
    logWarning(
      'No RSS items could be fetched from any configured feed. Keeping existing Firebase RTDB data untouched.'
    );
    return;
  }

  const needsExistingMerge =
    rawTopNews.length === 0 ||
    rawWb.length === 0 ||
    rawJobs.length === 0 ||
    rawGlobal.length === 0 ||
    rawTech.length === 0 ||
    rawEntertainment.length === 0;
  const existingPromise = needsExistingMerge
    ? fetchExistingFirebasePayload()
    : Promise.resolve(null);

  console.log(
    ai
      ? `Processing items sequentially via Gemini (${GEMINI_MODEL}) with fast 429 RSS fallback...`
      : 'Processing sanitized RSS items (no Gemini API key configured)...'
  );

  // Process sections sequentially so Gemini never gets burst-throttled and 429 short-circuits immediately.
  const geminiState = { rateLimited: false };
  const sectionInputs = [
    ['topNews', FEED_SOURCES.topNews.label, rawTopNews],
    ['wb', FEED_SOURCES.wb.label, rawWb],
    ['jobs', FEED_SOURCES.jobs.label, rawJobs],
    ['global', FEED_SOURCES.global.label, rawGlobal],
    ['tech', FEED_SOURCES.tech.label, rawTech],
    ['entertainment', FEED_SOURCES.entertainment.label, rawEntertainment],
  ];
  const freshBySection = {};

  for (let i = 0; i < sectionInputs.length; i += 1) {
    const [key, label, items] = sectionInputs[i];
    const elapsedMs = Date.now() - startedAt;
    const remainingBudgetMs = TOTAL_BUDGET_MS - 15_000 - elapsedMs; // Reserve 15s for Firebase PUT.

    freshBySection[key] = await rewriteSectionWithGemini(
      ai,
      key,
      label,
      items,
      geminiState,
      remainingBudgetMs
    );

    if (ai && !geminiState.rateLimited && items.length > 0 && i < sectionInputs.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, GEMINI_PACE_DELAY_MS));
    }
  }

  const existing = await existingPromise;

  const mergeSection = (key, fresh) => {
    if (fresh.length > 0) return fresh;
    const preserved = getSectionArray(existing, key);
    if (preserved.length > 0) {
      logWarning(`[${key}] Feed returned 0 items; preserving ${preserved.length} existing item(s) in Firebase.`);
      return preserved;
    }
    logWarning(`[${key}] Feed returned 0 items and no existing items were found.`);
    return [];
  };

  const payload = {
    topNews: mergeSection('topNews', freshBySection.topNews),
    wb: mergeSection('wb', freshBySection.wb),
    jobs: mergeSection('jobs', freshBySection.jobs),
    global: mergeSection('global', freshBySection.global),
    tech: mergeSection('tech', freshBySection.tech),
    entertainment: mergeSection('entertainment', freshBySection.entertainment),
    updatedAt: new Date().toISOString(),
  };

  console.log('Pushing grouped feed payload to Firebase Realtime Database (/quicknews.json)...');
  const pushed = await pushToFirebase(payload);

  if (!pushed) {
    logWarning('Firebase RTDB update did not succeed. Review the error details logged above.');
    return;
  }

  const totalSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `Done in ${totalSec}s! Updated /quicknews.json at ${payload.updatedAt} (topNews: ${payload.topNews.length}, wb: ${payload.wb.length}, jobs: ${payload.jobs.length}, global: ${payload.global.length}, tech: ${payload.tech.length}, entertainment: ${payload.entertainment.length})`
  );
}

main().catch((error) => {
  logError(`[fetch-news] Unexpected error: ${error?.message || error}`);
  process.exitCode = 0;
});
