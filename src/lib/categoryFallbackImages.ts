import businessImg from '../assets/images/news_mumbai_business_1798566607807.jpg';
import entertainmentImg from '../assets/images/news_cinema_entertainment_1798566608890.jpg';
import globalImg from '../assets/images/global_world_desk_1798639749262.jpg';
import jobsImg from '../assets/images/news_metro_india_1798566609018.jpg';
import sportsImg from '../assets/images/news_cricket_sports_1798566608848.jpg';
import techImg from '../assets/images/news_isro_tech_1798566607644.jpg';
import topNewsImg from '../assets/images/hero_parliament_delhi_1798566606400.jpg';
import wbImg from '../assets/images/wb_kolkata_bridge_1798569343954.jpg';
import wbNorthImg from '../assets/images/wb_north_bengal_1798569345084.jpg';
import { ArticleCategory, WBRegionFilter } from '../types/news';

/**
 * Guaranteed local high-resolution editorial fallback images bundled by Vite.
 * Used whenever an RSS article has no `imageUrl` or an external image fails to load (`onError`).
 */
export function getCategoryFallbackImage(
  category?: ArticleCategory | 'Top News' | 'Jobs' | string,
  region?: Exclude<WBRegionFilter, 'All WB'> | string,
  contextText = ''
): string {
  const cat = (category ?? '').toLowerCase();
  const reg = (region ?? '').toLowerCase();
  const text = `${cat} ${reg} ${contextText}`.toLowerCase();

  if (cat.includes('job') || cat.includes('recruit')) {
    return jobsImg;
  }

  if (cat === 'wb' || cat.includes('west bengal') || text.includes('kolkata')) {
    if (
      reg.includes('north') ||
      reg.includes('malda') ||
      text.includes('north bengal') ||
      text.includes('siliguri') ||
      text.includes('darjeeling') ||
      text.includes('jalpaiguri') ||
      text.includes('malda')
    ) {
      return wbNorthImg;
    }
    return wbImg;
  }

  if (cat.includes('tech') || cat.includes('ai') || cat.includes('cyber') || cat.includes('isro')) {
    return techImg;
  }
  if (cat.includes('sport') || cat.includes('cricket') || cat.includes('ipl') || cat.includes('football')) {
    return sportsImg;
  }
  if (cat.includes('business') || cat.includes('econom') || cat.includes('market') || cat.includes('finance')) {
    return businessImg;
  }
  if (cat.includes('entertain') || cat.includes('cinema') || cat.includes('bollywood') || cat.includes('movie')) {
    return entertainmentImg;
  }
  if (cat.includes('global') || cat.includes('world') || cat.includes('internat')) {
    return globalImg;
  }

  return topNewsImg;
}
