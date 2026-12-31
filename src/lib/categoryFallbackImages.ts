import globalSummitImg from '../assets/images/global_summit_diplomacy_1798693592785.jpg';
import globalImg from '../assets/images/global_world_desk_1798639749262.jpg';
import topNewsImg from '../assets/images/hero_parliament_delhi_1798566606400.jpg';
import indiaInfraImg from '../assets/images/india_infrastructure_airport_1798693591517.jpg';
import jobsStudyImg from '../assets/images/jobs_exam_study_1798693590914.jpg';
import jobsGovtImg from '../assets/images/jobs_govt_building_1798693591599.jpg';
import jobsOfficeImg from '../assets/images/jobs_office_career_1798693589673.jpg';
import entertainmentImg from '../assets/images/news_cinema_entertainment_1798566608890.jpg';
import sportsImg from '../assets/images/news_cricket_sports_1798566608848.jpg';
import techImg from '../assets/images/news_isro_tech_1798566607644.jpg';
import metroRailImg from '../assets/images/news_metro_india_1798566609018.jpg';
import businessImg from '../assets/images/news_mumbai_business_1798566607807.jpg';
import wbStreetImg from '../assets/images/wb_city_street_1798693591849.jpg';
import wbImg from '../assets/images/wb_kolkata_bridge_1798569343954.jpg';
import wbNorthImg from '../assets/images/wb_north_bengal_1798569345084.jpg';
import { ArticleCategory, WBRegionFilter } from '../types/news';

const GENERIC_FALLBACK_FILENAMES = new Set([
  'top-news.jpg',
  'india.jpg',
  'india-infra.jpg',
  'wb.jpg',
  'wb-north.jpg',
  'wb-street.jpg',
  'jobs.jpg',
  'jobs-study.jpg',
  'jobs-govt.jpg',
  'jobs-office.jpg',
  'metro-rail.jpg',
  'tech.jpg',
  'sports.jpg',
  'business.jpg',
  'entertainment.jpg',
  'global.jpg',
  'global-summit.jpg',
]);

/**
 * Returns true when an image URL points to one of QuickNews IN's generic local
 * fallback paths (rather than a real publisher photograph from the RSS feed).
 * This allows the client to upgrade legacy repeated fallback URLs saved in
 * Firebase RTDB (such as the old metro train photo reused across every job).
 */
export function isGenericFallbackImageUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return true;

  const match = trimmed.match(/\/images\/([a-z0-9_-]+\.jpg)(?:[?#].*)?$/i);
  if (match && GENERIC_FALLBACK_FILENAMES.has(match[1])) {
    return true;
  }
  return false;
}

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function dedupe(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of urls) {
    if (!seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  }
  return out;
}

const RAIL_TRANSIT_RX = /\b(railways?|rrb|irctc|metro|train|vande bharat|loco|alp|station|tram|bus route)\b/i;
const AIRPORT_INFRA_RX = /\b(airport|aviation|flight|expressway|highway|flyover|infrastructure|port|terminal|city|bengaluru|bangalore|chennai|hyderabad|smart city|traffic|urban)\b/i;
const EXAM_STUDY_RX = /\b(upsc|ssc|wbpsc|exam|calendar|syllabus|cut ?off|admit card|result|rank|neet|jee|study|student|aspirant|scholarship|university|college|school|cbt|test|merit|board)\b/i;
const OFFICE_CAREER_RX = /\b(bank|banking|ibps|sbi|rbi|clerk|po\b|officer|corporate|it job|software|engineer|manager|consultant|walk-in|hiring|private|company|career|salary|startup|internship|tech)\b/i;
const GOVT_CIVIC_RX = /\b(govt|government|ministry|secretariat|cabinet|assembly|parliament|lok sabha|rajya sabha|supreme court|high court|court|judge|commission|psu|police|welfare|scheme|voter|election|sir\b|mamata|modi|cm\b|pm\b|minister|notification|vacancy|recruitment|defence|army|navy)\b/i;
const NORTH_BENGAL_RX = /\b(north bengal|siliguri|darjeeling|jalpaiguri|malda|cooch behar|alipurduar|kalimpong|bagdogra|hills?)\b/i;
const KOLKATA_BRIDGE_RX = /\b(howrah bridge|hooghly|vidyasagar|river|ghat|ferry|ganga|bridge)\b/i;
const TECH_RX = /\b(tech|ai\b|artificial intelligence|isro|space|rocket|satellite|chip|semiconductor|cyber|gadget|smartphone|iphone|android|app|software|cloud|data|drone|robot|science|quantum|5g|6g|digital|startup|google|apple|microsoft|meta|openai|nvidia)\b/i;
const SPORTS_RX = /\b(cricket|ipl|bcci|football|soccer|mohun bagan|east bengal|fifa|olympic|badminton|tennis|hockey|match|stadium|world cup|t20|odi|test series|kohli|rohit|bumrah|dhoni|medal|athlete|sport)\b/i;
const BUSINESS_RX = /\b(sensex|nifty|stock|market|share|ipo|gdp|inflation|economy|economic|rupee|inr|gst|tax|budget|revenue|profit|export|tariff|oil|gold|crude|crore|lakh|billion|investment|bank|finance|business|company|trade|deal)\b/i;
const ENTERTAINMENT_RX = /\b(bollywood|tollywood|hollywood|cinema|movie|film|box office|trailer|actor|actress|director|ott|netflix|music|song|concert|album|celebrity|festival|theatre|drama|award|web series|tv show|singer|star)\b/i;
const DIPLOMACY_RX = /\b(summit|diploma|un\b|united nations|g20|g7|nato|treaty|ceasefire|sanction|putin|xi jinping|trump|biden|president|prime minister|embassy|foreign|bilateral|talks|exchange|parliament|election|war|ukraine|russia|china|israel|gaza|iran|taiwan|europe|eu\b|us\b|uk\b)\b/i;

/**
 * Returns an ordered, topic-appropriate list of bundled local editorial images
 * for an article or job listing. Adjacent cards can rotate through this list
 * so consecutive stories never display identical photos.
 */
export function getFallbackImagePool(
  category?: ArticleCategory | 'Top News' | 'Jobs' | string,
  region?: Exclude<WBRegionFilter, 'All WB'> | string,
  contextText = ''
): string[] {
  const cat = (category ?? '').toLowerCase();
  const reg = (region ?? '').toLowerCase();
  const text = `${cat} ${reg} ${contextText}`;
  const lower = text.toLowerCase();

  // 1. Jobs & Recruitment — prioritize study/exam, govt secretariat, and office visuals.
  // Only use the metro/rail photo when the job is genuinely railway/metro/transport related!
  if (cat.includes('job') || cat.includes('recruit')) {
    const pool: string[] = [];
    if (RAIL_TRANSIT_RX.test(lower)) pool.push(metroRailImg);
    if (EXAM_STUDY_RX.test(lower)) pool.push(jobsStudyImg);
    if (OFFICE_CAREER_RX.test(lower)) pool.push(jobsOfficeImg);
    if (GOVT_CIVIC_RX.test(lower)) pool.push(jobsGovtImg);
    pool.push(jobsStudyImg, jobsGovtImg, jobsOfficeImg);
    return dedupe(pool);
  }

  // 2. West Bengal — blend Kolkata street, Howrah Bridge, North Bengal hills, and context cues.
  if (cat === 'wb' || cat.includes('west bengal')) {
    const pool: string[] = [];
    if (NORTH_BENGAL_RX.test(lower)) pool.push(wbNorthImg);
    if (KOLKATA_BRIDGE_RX.test(lower)) pool.push(wbImg);
    if (RAIL_TRANSIT_RX.test(lower)) pool.push(metroRailImg);
    if (GOVT_CIVIC_RX.test(lower)) pool.push(jobsGovtImg);
    if (SPORTS_RX.test(lower)) pool.push(sportsImg);
    if (ENTERTAINMENT_RX.test(lower)) pool.push(entertainmentImg);
    if (TECH_RX.test(lower)) pool.push(techImg);
    if (BUSINESS_RX.test(lower)) pool.push(businessImg);
    if (AIRPORT_INFRA_RX.test(lower)) pool.push(indiaInfraImg);
    pool.push(wbStreetImg, wbImg, wbNorthImg, jobsGovtImg, topNewsImg);
    return dedupe(pool);
  }

  // 3. Global / World Desk — alternate diplomacy summit, world desk, and topic-matched visuals.
  if (cat.includes('global') || cat.includes('world') || cat.includes('internat')) {
    const pool: string[] = [];
    if (DIPLOMACY_RX.test(lower)) pool.push(globalSummitImg);
    if (TECH_RX.test(lower)) pool.push(techImg);
    if (BUSINESS_RX.test(lower)) pool.push(businessImg);
    if (AIRPORT_INFRA_RX.test(lower)) pool.push(indiaInfraImg);
    pool.push(globalSummitImg, globalImg, jobsGovtImg, businessImg, indiaInfraImg);
    return dedupe(pool);
  }

  // 4. Dedicated Topic Categories
  if (cat.includes('tech') || cat.includes('ai') || cat.includes('cyber') || cat.includes('isro')) {
    return dedupe([techImg, jobsOfficeImg, indiaInfraImg, globalImg]);
  }
  if (cat.includes('entertain') || cat.includes('cinema') || cat.includes('bollywood') || cat.includes('movie')) {
    return dedupe([entertainmentImg, wbStreetImg, globalImg, indiaInfraImg]);
  }
  if (cat.includes('sport') || cat.includes('cricket') || cat.includes('ipl') || cat.includes('football')) {
    return dedupe([sportsImg, indiaInfraImg, wbImg]);
  }
  if (cat.includes('business') || cat.includes('econom') || cat.includes('market') || cat.includes('finance')) {
    return dedupe([businessImg, jobsOfficeImg, indiaInfraImg, jobsGovtImg]);
  }
  if (cat.includes('politic')) {
    return dedupe([topNewsImg, jobsGovtImg, wbStreetImg, indiaInfraImg]);
  }

  // 5. Top News / India — match subtopic strongly before falling back to varied Indian civic visuals.
  const pool: string[] = [];
  if (TECH_RX.test(lower)) pool.push(techImg);
  if (SPORTS_RX.test(lower)) pool.push(sportsImg);
  if (ENTERTAINMENT_RX.test(lower)) pool.push(entertainmentImg);
  if (RAIL_TRANSIT_RX.test(lower)) pool.push(metroRailImg);
  if (AIRPORT_INFRA_RX.test(lower)) pool.push(indiaInfraImg);
  if (BUSINESS_RX.test(lower)) pool.push(businessImg);
  if (NORTH_BENGAL_RX.test(lower)) pool.push(wbNorthImg);
  if (lower.includes('kolkata') || lower.includes('west bengal')) pool.push(wbStreetImg, wbImg);
  if (EXAM_STUDY_RX.test(lower)) pool.push(jobsStudyImg);
  if (GOVT_CIVIC_RX.test(lower)) pool.push(jobsGovtImg, topNewsImg);
  pool.push(indiaInfraImg, jobsGovtImg, topNewsImg, jobsOfficeImg, wbStreetImg);
  return dedupe(pool);
}

/**
 * Picks a single topic-appropriate bundled image, avoiding any URLs in `excludeUrls`
 * when an alternative exists in the pool.
 */
export function getCategoryFallbackImage(
  category?: ArticleCategory | 'Top News' | 'Jobs' | string,
  region?: Exclude<WBRegionFilter, 'All WB'> | string,
  contextText = '',
  excludeUrls: string[] = []
): string {
  const pool = getFallbackImagePool(category, region, contextText);
  if (pool.length === 0) return topNewsImg;

  const excluded = new Set(excludeUrls);
  const available = pool.filter((u) => !excluded.has(u));
  if (available.length > 0) {
    return available[0];
  }

  // Deterministic tie-breaker if all candidates are excluded.
  const idx = stableHash(contextText || category || 'qn') % pool.length;
  return pool[idx];
}

/**
 * Ensures consecutive items in a visible list do not reuse the same fallback photo.
 * Real external publisher images (non-generic URLs) are always preserved verbatim.
 */
export function assignVariedImages<
  T extends {
    imageUrl?: string;
    category?: string;
    region?: string;
    headline?: string;
    title?: string;
    summary?: string;
    displayCategory?: string;
    rawCategory?: string;
    isJob?: boolean;
  }
>(items: T[]): T[] {
  const recentUrls: string[] = [];
  const usageCounts = new Map<string, number>();

  return items.map((item, idx) => {
    const rawUrl = (item.imageUrl ?? '').trim();
    const isRealExternal =
      Boolean(rawUrl) &&
      /^https?:\/\//i.test(rawUrl) &&
      !isGenericFallbackImageUrl(rawUrl);

    if (isRealExternal) {
      recentUrls.push(rawUrl);
      if (recentUrls.length > 2) recentUrls.shift();
      return item;
    }

    const effectiveCategory = item.isJob ? 'Jobs' : item.category;
    const context = `${item.displayCategory ?? item.rawCategory ?? ''} ${item.headline ?? item.title ?? ''} ${item.summary ?? ''}`;
    const pool = getFallbackImagePool(effectiveCategory, item.region, context);

    const prevUrl = recentUrls[recentUrls.length - 1];
    const nonAdjacent = pool.filter((u) => u !== prevUrl);
    const candidates = nonAdjacent.length > 0 ? nonAdjacent : pool;

    // Pick the least-used candidate that wasn't just shown, breaking ties cleanly.
    let bestUrl = candidates[idx % candidates.length];
    let bestScore = Number.POSITIVE_INFINITY;
    for (let i = 0; i < candidates.length; i += 1) {
      const candidate = candidates[i];
      const used = usageCounts.get(candidate) ?? 0;
      const recentlyUsedPenalty = recentUrls.includes(candidate) ? 3 : 0;
      // Preserve slight preference for top semantic match (i === 0) while rotating heavily used images out.
      const score = used * 2 + recentlyUsedPenalty + i * 0.35;
      if (score < bestScore) {
        bestScore = score;
        bestUrl = candidate;
      }
    }

    usageCounts.set(bestUrl, (usageCounts.get(bestUrl) ?? 0) + 1);
    recentUrls.push(bestUrl);
    if (recentUrls.length > 2) recentUrls.shift();

    return {
      ...item,
      imageUrl: bestUrl,
    };
  });
}
