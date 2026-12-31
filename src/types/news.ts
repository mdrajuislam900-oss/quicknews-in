export type NewsCategory =
  | 'Top News'
  | 'WB'
  | 'Jobs'
  | 'India'
  | 'Global'
  | 'Politics'
  | 'Tech'
  | 'Sports'
  | 'Business'
  | 'Entertainment';

export type ArticleCategory = Exclude<NewsCategory, 'Top News' | 'Jobs'>;

export type WBRegionFilter =
  | 'All WB'
  | 'Kolkata'
  | 'North Bengal'
  | 'Malda'
  | 'Civic & Power';

export type JobFilterCategory = 'All Jobs' | 'Govt/PSU' | 'Field & Ops' | 'Private';

export type JobCategory = Exclude<JobFilterCategory, 'All Jobs'>;

export type GraphicVariant = 'policy' | 'economy' | 'digital' | 'athletics' | 'culture';

export interface JobPostWiseVacancy {
  postName: string;
  count: number;
}

export interface JobVacancies {
  totalCount: number | null;
  postWise: JobPostWiseVacancy[];
}

export interface JobDetails {
  pdfUrl: string | null;
  officialApplyUrl: string | null;
  applicationStartDate: string | null;
  applicationEndDate: string | null;
  vacancies: JobVacancies;
  educationQualification: string | null;
  experienceCriteria: string | null;
  organization?: string | null;
  department?: string | null;
  location?: string | null;
  salaryRange?: string | null;
}

export interface QuickNewsFeedItem {
  id?: string;
  headline: string;
  shortSummary?: string;
  category?: string;
  link?: string;
  pubDate?: string;
  imageUrl?: string;
  logoUrl?: string | null;
  organization?: string | null;
  department?: string | null;
  location?: string | null;
  salaryRange?: string | null;
  pdfUrl?: string | null;
  officialApplyUrl?: string | null;
  applicationStartDate?: string | null;
  applicationEndDate?: string | null;
  vacancies?: JobVacancies | string | null;
  educationQualification?: string | null;
  experienceCriteria?: string | null;
}

export interface QuickNewsPayload {
  topNews?: QuickNewsFeedItem[] | Record<string, QuickNewsFeedItem | null> | null;
  wb?: QuickNewsFeedItem[] | Record<string, QuickNewsFeedItem | null> | null;
  jobs?: QuickNewsFeedItem[] | Record<string, QuickNewsFeedItem | null> | null;
  global?: QuickNewsFeedItem[] | Record<string, QuickNewsFeedItem | null> | null;
  world?: QuickNewsFeedItem[] | Record<string, QuickNewsFeedItem | null> | null;
  tech?: QuickNewsFeedItem[] | Record<string, QuickNewsFeedItem | null> | null;
  entertainment?: QuickNewsFeedItem[] | Record<string, QuickNewsFeedItem | null> | null;
  updatedAt?: string | null;
}

export interface Article {
  id: string;
  slug: string;
  headline: string;
  summary: string;
  category: ArticleCategory;
  displayCategory?: string;
  externalLink?: string;
  author: string;
  location: string;
  publishedAt: string; // ISO 8601 timestamp or RSS date string
  readingTimeMinutes: number;
  imageUrl?: string;
  imageCaption?: string;
  graphicVariant?: GraphicVariant;
  graphicLabel?: string;
  highlights: string[];
  body: string[];
  featured?: boolean;
  isTopStory?: boolean;
  isJob?: boolean;
  jobDetails?: JobDetails;
  logoUrl?: string | null;
  region?: Exclude<WBRegionFilter, 'All WB'>;
  source?: 'firebase' | 'sample' | 'published-draft';
}

export interface DraftArticle extends Omit<Article, 'publishedAt' | 'featured'> {
  generatedAt: string;
  status: 'draft' | 'published';
  sourceNote: string;
}

export interface JobListing {
  id: string;
  title: string;
  organization?: string | null;
  department?: string | null;
  category: JobCategory;
  rawCategory?: string;
  location?: string | null;
  qualification?: string | null;
  postedAt: string; // ISO 8601 timestamp or RSS date string
  lastDate?: string | null; // ISO 8601 date string (YYYY-MM-DD)
  pdfUrl: string | null;
  officialApplyUrl: string | null;
  applicationStartDate: string | null;
  applicationEndDate: string | null;
  vacancies: JobVacancies;
  educationQualification: string | null;
  experienceCriteria: string | null;
  salaryRange?: string | null;
  applyUrl: string;
  summary: string;
  imageUrl?: string;
  logoUrl?: string | null;
  source?: 'firebase' | 'sample';
}

export type MatchStatus = 'LIVE' | 'UPCOMING' | 'RESULT' | 'STUMPS';

export interface CricketTeamScore {
  code: string;
  name: string;
  score?: string;
  overs?: string;
  isBatting?: boolean;
}

export interface CricketMatch {
  id: string;
  series: string;
  status: MatchStatus;
  teamA: CricketTeamScore;
  teamB: CricketTeamScore;
  summary: string;
  venue?: string;
  updatedAt?: string;
  source?: 'firebase' | 'sample';
}

export const CATEGORIES: NewsCategory[] = [
  'Top News',
  'WB',
  'Jobs',
  'India',
  'Global',
  'Politics',
  'Tech',
  'Sports',
  'Business',
  'Entertainment',
];

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
  'WB',
  'India',
  'Global',
  'Politics',
  'Tech',
  'Sports',
  'Business',
  'Entertainment',
];

export const WB_REGION_FILTERS: WBRegionFilter[] = [
  'All WB',
  'Kolkata',
  'North Bengal',
  'Malda',
  'Civic & Power',
];

export const JOB_FILTER_CATEGORIES: JobFilterCategory[] = [
  'All Jobs',
  'Govt/PSU',
  'Field & Ops',
  'Private',
];
