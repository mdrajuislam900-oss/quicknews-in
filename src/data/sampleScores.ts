import { CricketMatch } from '../types/news';

const minsAgo = (m: number) => new Date(Date.now() - m * 60 * 1000).toISOString();

/**
 * Fallback Cricket & IPL score feed mirroring the Firebase Realtime Database `/live_scores` node.
 * Keeps the header ticker and Sports Match Center polished during off-season or local previews.
 */
export const SAMPLE_SCORES: CricketMatch[] = [
  {
    id: 'match-ipl-kkr-mi',
    series: 'IPL T20',
    status: 'LIVE',
    teamA: { code: 'MI', name: 'Mumbai Indians', score: '191/6', overs: '20.0' },
    teamB: { code: 'KKR', name: 'Kolkata Knight Riders', score: '168/4', overs: '17.4', isBatting: true },
    summary: 'KKR need 24 runs off 14 balls',
    venue: 'Eden Gardens, Kolkata',
    updatedAt: minsAgo(1),
    source: 'sample',
  },
  {
    id: 'match-ind-aus-test',
    series: 'Test Series · Day 3',
    status: 'STUMPS',
    teamA: { code: 'IND', name: 'India', score: '342 & 128/3', overs: '38.0', isBatting: true },
    teamB: { code: 'AUS', name: 'Australia', score: '276', overs: '79.2' },
    summary: 'Stumps: India lead by 194 runs',
    venue: 'M. Chinnaswamy, Bengaluru',
    updatedAt: minsAgo(18),
    source: 'sample',
  },
  {
    id: 'match-ipl-rcb-csk',
    series: 'IPL T20',
    status: 'RESULT',
    teamA: { code: 'CSK', name: 'Chennai Super Kings', score: '174/7', overs: '20.0' },
    teamB: { code: 'RCB', name: 'Royal Challengers', score: '177/5', overs: '19.1' },
    summary: 'RCB won by 5 wickets (5 balls left)',
    venue: 'MA Chidambaram, Chennai',
    updatedAt: minsAgo(95),
    source: 'sample',
  },
  {
    id: 'match-ranji-ben-mum',
    series: 'Ranji Trophy',
    status: 'UPCOMING',
    teamA: { code: 'BEN', name: 'Bengal' },
    teamB: { code: 'DEL', name: 'Delhi' },
    summary: 'Starts tomorrow · 9:30 AM IST',
    venue: 'Jadavpur Campus, Kolkata',
    updatedAt: minsAgo(120),
    source: 'sample',
  },
];
