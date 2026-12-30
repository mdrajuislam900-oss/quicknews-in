import { CricketMatch } from '../types/news';

/**
 * Safe off-season / no-live-feed fallback entries for the Cricket Scores strip.
 * Intentionally avoids hardcoded "LIVE" tags, fabricated match scores, or fake
 * "1 min ago" timestamps when Firebase RTDB `/live_scores` is empty or unreachable.
 */
export const SAMPLE_SCORES: CricketMatch[] = [
  {
    id: 'preview-india-international',
    series: 'International Cricket',
    status: 'UPCOMING',
    teamA: { code: 'IND', name: 'India' },
    teamB: { code: 'INTL', name: 'World Fixtures' },
    summary: 'No live match feed active right now',
    venue: 'Open Sports for latest updates',
    source: 'sample',
  },
  {
    id: 'preview-ipl-t20',
    series: 'IPL T20',
    status: 'UPCOMING',
    teamA: { code: 'KKR', name: 'Kolkata Knight Riders' },
    teamB: { code: 'IPL', name: 'Season Schedule' },
    summary: 'Live scores appear when matches go live',
    venue: 'Eden Gardens & Indian venues',
    source: 'sample',
  },
  {
    id: 'preview-bengal-domestic',
    series: 'Domestic · Ranji Trophy',
    status: 'UPCOMING',
    teamA: { code: 'BEN', name: 'Bengal' },
    teamB: { code: 'DOM', name: 'Domestic Fixtures' },
    summary: 'Awaiting live feed sync from scoreboard',
    venue: 'Kolkata & India',
    source: 'sample',
  },
];
