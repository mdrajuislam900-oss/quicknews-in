import financeDaImg from '../assets/images/finance_da_treasury_1798694276941.jpg';
import globalSummitImg from '../assets/images/global_summit_diplomacy_1798693592785.jpg';
import globalTradeImg from '../assets/images/global_trade_energy_1798694277873.jpg';
import globalImg from '../assets/images/global_world_desk_1798639749262.jpg';
import topNewsImg from '../assets/images/hero_parliament_delhi_1798566606400.jpg';
import indiaInfraImg from '../assets/images/india_infrastructure_airport_1798693591517.jpg';
import campusImg from '../assets/images/india_university_campus_1798694276147.jpg';
import jobsStudyImg from '../assets/images/jobs_exam_study_1798693590914.jpg';
import jobsGovtImg from '../assets/images/jobs_govt_building_1798693591599.jpg';
import jobsOfficeImg from '../assets/images/jobs_office_career_1798693589673.jpg';
import entertainmentImg from '../assets/images/news_cinema_entertainment_1798566608890.jpg';
import sportsImg from '../assets/images/news_cricket_sports_1798566608848.jpg';
import techImg from '../assets/images/news_isro_tech_1798566607644.jpg';
import metroRailImg from '../assets/images/news_metro_india_1798566609018.jpg';
import businessImg from '../assets/images/news_mumbai_business_1798566607807.jpg';
import politicsBriefingImg from '../assets/images/politics_press_briefing_1798694277415.jpg';
import techAiImg from '../assets/images/tech_ai_datacenter_1798694278040.jpg';
import wbStreetImg from '../assets/images/wb_city_street_1798693591849.jpg';
import wbImg from '../assets/images/wb_kolkata_bridge_1798569343954.jpg';
import wbRiversideImg from '../assets/images/wb_kolkata_culture_1798694277208.jpg';
import wbNorthImg from '../assets/images/wb_north_bengal_1798569345084.jpg';
import { ArticleCategory, WBRegionFilter } from '../types/news';

const GENERIC_FALLBACK_FILENAMES = new Set([
  'top-news.jpg',
  'india.jpg',
  'india-infra.jpg',
  'india-campus.jpg',
  'wb.jpg',
  'wb-north.jpg',
  'wb-street.jpg',
  'wb-riverside.jpg',
  'jobs.jpg',
  'jobs-study.jpg',
  'jobs-govt.jpg',
  'jobs-office.jpg',
  'finance-da.jpg',
  'politics-briefing.jpg',
  'metro-rail.jpg',
  'tech.jpg',
  'tech-ai.jpg',
  'sports.jpg',
  'business.jpg',
  'entertainment.jpg',
  'global.jpg',
  'global-summit.jpg',
  'global-trade.jpg',
]);

/**
 * Full master pool of 21 distinct high-resolution local editorial photographs.
 * Used as the final zero-repeat reserve when a narrow subtopic pool is exhausted
 * during a single feed render.
 */
export const MASTER_EDITORIAL_IMAGES: string[] = [
  topNewsImg,
  wbStreetImg,
  jobsStudyImg,
  indiaInfraImg,
  financeDaImg,
  globalSummitImg,
  politicsBriefingImg,
  wbRiversideImg,
  jobsGovtImg,
  techAiImg,
  businessImg,
  globalTradeImg,
  campusImg,
  wbImg,
  jobsOfficeImg,
  techImg,
  sportsImg,
  wbNorthImg,
  entertainmentImg,
  metroRailImg,
  globalImg,
];

/**
 * Returns true when an image URL points to one of QuickNews IN's generic local
 * fallback paths (rather than a real publisher photograph from the RSS feed).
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
const AIRPORT_INFRA_RX = /\b(airport|aviation|flight|expressway|highway|flyover|infrastructure|port|terminal|bengaluru|bangalore|chennai|hyderabad|smart city|traffic|urban)\b/i;
const DA_FINANCE_RX = /\b(da\b|dearness allowance|pay commission|pension|salary hike|treasury|budget|allowance|arrears?|subsidy|refund|tax|gst|income tax|rupee|rbi|inflation|epfo|pf\b|fd\b|savings|interest rate|fiscal|cabinet approves)\b/i;
const EXAM_STUDY_RX = /\b(upsc|ssc|wbpsc|exam|calendar|syllabus|cut ?off|admit card|result|rank|neet|jee|study|student|aspirant|scholarship|cbt|test|merit|board exam)\b/i;
const CAMPUS_EDU_RX = /\b(university|college|school|campus|professor|faculty|admission|convocation|academic|teacher|tet\b|education|iit|iim|aiims|jadavpur|presidency|calcutta university)\b/i;
const OFFICE_CAREER_RX = /\b(bank|banking|ibps|sbi|clerk|po\b|officer|corporate|it job|software|engineer|manager|consultant|walk-in|hiring|private|company|career|startup|internship)\b/i;
const POLITICS_PRESS_RX = /\b(press|briefing|statement|accuses|alleges|speech|rally|debate|parliament|lok sabha|rajya sabha|assembly|cabinet|minister|modi|mamata|amit shah|rahul gandhi|bjp|tmc|congress|election|poll|voter|sir\b)\b/i;
const GOVT_CIVIC_RX = /\b(govt|government|ministry|secretariat|nabanna|supreme court|high court|court|judge|commission|psu|police|welfare|scheme|notification|vacancy|recruitment|defence|army|navy)\b/i;
const NORTH_BENGAL_RX = /\b(north bengal|siliguri|darjeeling|jalpaiguri|malda|cooch behar|alipurduar|kalimpong|bagdogra|hills?)\b/i;
const KOLKATA_BRIDGE_RX = /\b(howrah bridge|vidyasagar|bridge)\b/i;
const KOLKATA_RIVER_RX = /\b(hooghly|river|ghat|ferry|ganga|prinsep|riverside|morning|weather|mist|winter|fog|monsoon|rain|culture|book|poetry|heritage|park)\b/i;
const TECH_AI_RX = /\b(ai\b|artificial intelligence|data cent(?:er|re)|server|cloud|chip|semiconductor|openai|nvidia|google|microsoft|meta|cyber|quantum|software|laptop|compute)\b/i;
const TECH_SPACE_RX = /\b(isro|space|rocket|satellite|launch|moon|mars|orbit|gadget|smartphone|iphone|android|drone|robot|5g|6g|telecom|science|startup|app\b|ev\b)\b/i;
const SPORTS_RX = /\b(cricket|ipl|bcci|football|soccer|mohun bagan|east bengal|fifa|olympic|badminton|tennis|hockey|match|stadium|world cup|t20|odi|test series|kohli|rohit|bumrah|dhoni|medal|athlete|sport)\b/i;
const BUSINESS_RX = /\b(sensex|nifty|stock|market|share|ipo|gdp|economy|economic|revenue|profit|export|import|tariff|oil|gold|crude|crore|billion|investment|finance|business|company|trade|deal)\b/i;
const TRADE_ENERGY_RX = /\b(trade|port|shipping|container|cargo|solar|energy|renewable|climate|export|import|supply chain|oil|gas|tariff|logistics)\b/i;
const ENTERTAINMENT_RX = /\b(bollywood|tollywood|hollywood|cinema|movie|film|box office|trailer|actor|actress|director|ott|netflix|music|song|concert|album|celebrity|festival|theatre|drama|award|web series|tv show|singer|star)\b/i;
const DIPLOMACY_RX = /\b(summit|diploma|un\b|united nations|g20|g7|nato|treaty|ceasefire|sanction|putin|xi jinping|trump|biden|president|prime minister|embassy|foreign|bilateral|talks|exchange|war|ukraine|russia|china|israel|gaza|iran|taiwan|europe|eu\b|us\b|uk\b)\b/i;

/**
 * Returns an ordered, topic-appropriate list of bundled local editorial images
 * for an article or job listing, expanding into broader related visuals so a
 * strict zero-repeat allocator always has strong semantic choices.
 */
export function getFallbackImagePool(
  category?: ArticleCategory | 'Top News' | 'Jobs' | string,
  region?: Exclude<WBRegionFilter, 'All WB'> | string,
  contextText = ''
): string[] {
  const cat = (category ?? '').toLowerCase();
  const reg = (region ?? '').toLowerCase();
  const lower = `${cat} ${reg} ${contextText}`.toLowerCase();

  // 1. Jobs, Exams & DA/Salary Recruitment
  if (cat.includes('job') || cat.includes('recruit')) {
    const pool: string[] = [];
    if (RAIL_TRANSIT_RX.test(lower)) pool.push(metroRailImg);
    if (DA_FINANCE_RX.test(lower)) pool.push(financeDaImg);
    if (CAMPUS_EDU_RX.test(lower)) pool.push(campusImg);
    if (EXAM_STUDY_RX.test(lower)) pool.push(jobsStudyImg);
    if (OFFICE_CAREER_RX.test(lower)) pool.push(jobsOfficeImg);
    if (GOVT_CIVIC_RX.test(lower)) pool.push(jobsGovtImg);
    pool.push(
      jobsStudyImg,
      jobsGovtImg,
      campusImg,
      jobsOfficeImg,
      financeDaImg,
      politicsBriefingImg,
      topNewsImg,
      indiaInfraImg
    );
    return dedupe(pool);
  }

  // 2. West Bengal & Kolkata
  if (cat === 'wb' || cat.includes('west bengal')) {
    const pool: string[] = [];
    if (NORTH_BENGAL_RX.test(lower)) pool.push(wbNorthImg);
    if (DA_FINANCE_RX.test(lower)) pool.push(financeDaImg);
    if (KOLKATA_BRIDGE_RX.test(lower)) pool.push(wbImg);
    if (KOLKATA_RIVER_RX.test(lower)) pool.push(wbRiversideImg);
    if (CAMPUS_EDU_RX.test(lower)) pool.push(campusImg);
    if (RAIL_TRANSIT_RX.test(lower)) pool.push(metroRailImg);
    if (POLITICS_PRESS_RX.test(lower)) pool.push(politicsBriefingImg);
    if (GOVT_CIVIC_RX.test(lower)) pool.push(jobsGovtImg);
    if (SPORTS_RX.test(lower)) pool.push(sportsImg);
    if (ENTERTAINMENT_RX.test(lower)) pool.push(entertainmentImg);
    if (TECH_AI_RX.test(lower)) pool.push(techAiImg);
    if (TECH_SPACE_RX.test(lower)) pool.push(techImg);
    if (BUSINESS_RX.test(lower)) pool.push(businessImg);
    if (AIRPORT_INFRA_RX.test(lower)) pool.push(indiaInfraImg);
    pool.push(
      wbStreetImg,
      wbRiversideImg,
      wbImg,
      wbNorthImg,
      campusImg,
      jobsGovtImg,
      politicsBriefingImg,
      financeDaImg,
      topNewsImg,
      indiaInfraImg
    );
    return dedupe(pool);
  }

  // 3. Global / World Desk
  if (cat.includes('global') || cat.includes('world') || cat.includes('internat')) {
    const pool: string[] = [];
    if (TRADE_ENERGY_RX.test(lower)) pool.push(globalTradeImg);
    if (DIPLOMACY_RX.test(lower)) pool.push(globalSummitImg);
    if (DA_FINANCE_RX.test(lower) || BUSINESS_RX.test(lower)) pool.push(financeDaImg, businessImg);
    if (TECH_AI_RX.test(lower)) pool.push(techAiImg);
    if (TECH_SPACE_RX.test(lower)) pool.push(techImg);
    if (AIRPORT_INFRA_RX.test(lower)) pool.push(indiaInfraImg);
    pool.push(
      globalSummitImg,
      globalTradeImg,
      globalImg,
      politicsBriefingImg,
      techAiImg,
      businessImg,
      indiaInfraImg,
      jobsGovtImg
    );
    return dedupe(pool);
  }

  // 4. Dedicated Topic Categories
  if (cat.includes('tech') || cat.includes('ai') || cat.includes('cyber') || cat.includes('isro')) {
    const pool: string[] = [];
    if (TECH_AI_RX.test(lower)) pool.push(techAiImg);
    if (TECH_SPACE_RX.test(lower)) pool.push(techImg);
    pool.push(techAiImg, techImg, jobsOfficeImg, globalTradeImg, indiaInfraImg, campusImg, globalImg);
    return dedupe(pool);
  }

  if (cat.includes('entertain') || cat.includes('cinema') || cat.includes('bollywood') || cat.includes('movie')) {
    return dedupe([
      entertainmentImg,
      wbRiversideImg,
      wbStreetImg,
      campusImg,
      indiaInfraImg,
      globalImg,
      topNewsImg,
    ]);
  }

  if (cat.includes('sport') || cat.includes('cricket') || cat.includes('ipl') || cat.includes('football')) {
    return dedupe([sportsImg, indiaInfraImg, wbRiversideImg, wbImg, campusImg, globalImg]);
  }

  if (cat.includes('business') || cat.includes('econom') || cat.includes('market') || cat.includes('finance')) {
    const pool: string[] = [];
    if (DA_FINANCE_RX.test(lower)) pool.push(financeDaImg);
    if (TRADE_ENERGY_RX.test(lower)) pool.push(globalTradeImg);
    pool.push(businessImg, financeDaImg, globalTradeImg, jobsOfficeImg, indiaInfraImg, jobsGovtImg);
    return dedupe(pool);
  }

  if (cat.includes('politic')) {
    return dedupe([
      politicsBriefingImg,
      topNewsImg,
      jobsGovtImg,
      financeDaImg,
      wbStreetImg,
      indiaInfraImg,
      campusImg,
    ]);
  }

  // 5. Top News / India — match subtopic strongly first, then widen cleanly.
  const pool: string[] = [];
  if (DA_FINANCE_RX.test(lower)) pool.push(financeDaImg);
  if (TECH_AI_RX.test(lower)) pool.push(techAiImg);
  if (TECH_SPACE_RX.test(lower)) pool.push(techImg);
  if (SPORTS_RX.test(lower)) pool.push(sportsImg);
  if (ENTERTAINMENT_RX.test(lower)) pool.push(entertainmentImg);
  if (RAIL_TRANSIT_RX.test(lower)) pool.push(metroRailImg);
  if (AIRPORT_INFRA_RX.test(lower)) pool.push(indiaInfraImg);
  if (TRADE_ENERGY_RX.test(lower)) pool.push(globalTradeImg);
  if (BUSINESS_RX.test(lower)) pool.push(businessImg);
  if (NORTH_BENGAL_RX.test(lower)) pool.push(wbNorthImg);
  if (lower.includes('kolkata') || lower.includes('west bengal')) {
    pool.push(wbStreetImg, wbRiversideImg, wbImg);
  }
  if (CAMPUS_EDU_RX.test(lower)) pool.push(campusImg);
  if (EXAM_STUDY_RX.test(lower)) pool.push(jobsStudyImg);
  if (POLITICS_PRESS_RX.test(lower)) pool.push(politicsBriefingImg);
  if (GOVT_CIVIC_RX.test(lower)) pool.push(jobsGovtImg, topNewsImg);

  pool.push(
    indiaInfraImg,
    topNewsImg,
    politicsBriefingImg,
    jobsGovtImg,
    financeDaImg,
    jobsOfficeImg,
    campusImg,
    wbStreetImg,
    wbRiversideImg,
    globalTradeImg
  );
  return dedupe(pool);
}

/**
 * Picks a single topic-appropriate bundled image, avoiding any URLs in `excludeUrls`
 * when an unused alternative exists in the topic pool or master pool.
 */
export function getCategoryFallbackImage(
  category?: ArticleCategory | 'Top News' | 'Jobs' | string,
  region?: Exclude<WBRegionFilter, 'All WB'> | string,
  contextText = '',
  excludeUrls: Iterable<string> = []
): string {
  const pool = getFallbackImagePool(category, region, contextText);
  const excluded = new Set(excludeUrls);

  for (const candidate of pool) {
    if (!excluded.has(candidate)) return candidate;
  }
  for (const candidate of MASTER_EDITORIAL_IMAGES) {
    if (!excluded.has(candidate)) return candidate;
  }

  const idx = stableHash(contextText || category || 'qn') % MASTER_EDITORIAL_IMAGES.length;
  return MASTER_EDITORIAL_IMAGES[idx];
}

/**
 * Strict Zero-Repeat Photo Pool Allocator.
 *
 * Assigns a distinct image URL to every article/job in a feed render by tracking
 * `usedImageUrls`. Real external RSS publisher photos are preferred first —
 * provided they are valid, non-generic, and not already used by another card.
 * Duplicate or missing images receive the best unused photograph from their
 * matching subtopic pool, falling back to unused entries in the 21-photo master
 * pool before any reuse can ever occur.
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
>(items: T[], sharedUsedUrls?: Set<string>): T[] {
  const usedImageUrls = sharedUsedUrls ?? new Set<string>();
  const usageCounts = new Map<string, number>();
  let prevAssignedUrl: string | undefined;

  return items.map((item, idx) => {
    const rawUrl = (item.imageUrl ?? '').trim();
    const isRealExternal =
      Boolean(rawUrl) &&
      /^https?:\/\//i.test(rawUrl) &&
      !isGenericFallbackImageUrl(rawUrl);

    // Prefer article's own valid external RSS image if not already placed in this feed load.
    if (isRealExternal && !usedImageUrls.has(rawUrl)) {
      usedImageUrls.add(rawUrl);
      usageCounts.set(rawUrl, (usageCounts.get(rawUrl) ?? 0) + 1);
      prevAssignedUrl = rawUrl;
      return item;
    }

    const effectiveCategory = item.isJob ? 'Jobs' : item.category;
    const context = `${item.displayCategory ?? item.rawCategory ?? ''} ${item.headline ?? item.title ?? ''} ${item.summary ?? ''}`;
    const topicPool = getFallbackImagePool(effectiveCategory, item.region, context);

    // 1. First unused image from matching topic/subtopic pool.
    let chosen = topicPool.find((u) => !usedImageUrls.has(u));

    // 2. First unused image from the full 21-photo master editorial pool.
    if (!chosen) {
      chosen = MASTER_EDITORIAL_IMAGES.find((u) => !usedImageUrls.has(u));
    }

    // 3. Absolute overflow (>21 fallback cards in one render): pick least-used URL != previous item.
    if (!chosen) {
      const ordered = dedupe([...topicPool, ...MASTER_EDITORIAL_IMAGES]).filter(
        (u) => u !== prevAssignedUrl
      );
      const candidates = ordered.length > 0 ? ordered : MASTER_EDITORIAL_IMAGES;
      let bestUrl = candidates[idx % candidates.length];
      let bestCount = Number.POSITIVE_INFINITY;
      for (const candidate of candidates) {
        const count = usageCounts.get(candidate) ?? 0;
        if (count < bestCount) {
          bestCount = count;
          bestUrl = candidate;
        }
      }
      chosen = bestUrl;
    }

    usedImageUrls.add(chosen);
    usageCounts.set(chosen, (usageCounts.get(chosen) ?? 0) + 1);
    prevAssignedUrl = chosen;

    return {
      ...item,
      imageUrl: chosen,
    };
  });
}
