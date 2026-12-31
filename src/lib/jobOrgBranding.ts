export interface JobOrgProfile {
  key: string;
  shortName: string;
  fullName: string;
  sector: string;
  monogram: string;
  accentBg: string;
  accentText: string;
  bannerFrom: string;
  bannerTo: string;
  borderTint: string;
  icon: 'shield' | 'bolt' | 'train' | 'health' | 'bank' | 'award' | 'building' | 'book' | 'scale' | 'cpu' | 'fuel';
}

const JOB_ORG_PROFILES: Array<{ rx: RegExp; profile: JobOrgProfile }> = [
  {
    rx: /\b(wbsedcl|wbsetcl|wbpdcl|power|electricity|sub[- ]?station|dvc|ntpc|pgcil|grid)\b/i,
    profile: {
      key: 'power-energy',
      shortName: 'POWER / ENERGY',
      fullName: 'Power & Utility Board',
      sector: 'Electricity & Grid PSU',
      monogram: 'PWR',
      accentBg: '#d97706',
      accentText: '#ffffff',
      bannerFrom: '#1c1917',
      bannerTo: '#292014',
      borderTint: '#78350f',
      icon: 'bolt',
    },
  },
  {
    rx: /\b(wbpsc|psc\s*wb|west bengal public service)\b/i,
    profile: {
      key: 'wbpsc',
      shortName: 'WBPSC',
      fullName: 'WB Public Service Commission',
      sector: 'West Bengal State Recruitment',
      monogram: 'WB',
      accentBg: '#1d4ed8',
      accentText: '#ffffff',
      bannerFrom: '#111827',
      bannerTo: '#172554',
      borderTint: '#1e3a8a',
      icon: 'building',
    },
  },
  {
    rx: /\b(wbprb|wb\s*police|kolkata police|police|constable|si\b|sub[- ]?inspector|crpf|bsf|cisf|itbp|ssb|defence|army|navy|air\s*force|agniveer|nda|cds)\b/i,
    profile: {
      key: 'defence-police',
      shortName: 'POLICE & DEFENCE',
      fullName: 'Uniformed Services Recruitment',
      sector: 'Law Enforcement & Defence',
      monogram: 'DEF',
      accentBg: '#991b1b',
      accentText: '#ffffff',
      bannerFrom: '#1c1616',
      bannerTo: '#311515',
      borderTint: '#7f1d1d',
      icon: 'shield',
    },
  },
  {
    rx: /\b(rrc|rrb|railway|irctc|eastern railway|south eastern|metro rail|loco pilot|alp\b)\b/i,
    profile: {
      key: 'railways',
      shortName: 'INDIAN RAILWAYS',
      fullName: 'Railway Recruitment Board / Cell',
      sector: 'Ministry of Railways',
      monogram: 'RRB',
      accentBg: '#b91c1c',
      accentText: '#ffffff',
      bannerFrom: '#18181b',
      bannerTo: '#2c1616',
      borderTint: '#7f1d1d',
      icon: 'train',
    },
  },
  {
    rx: /\b(wbhealth|wbhrb|nhm|health|hospital|aiims|nurse|nursing|doctor|medical|mbbs|pharmacist|cho\b|esic)\b/i,
    profile: {
      key: 'health',
      shortName: 'HEALTH & MEDICAL',
      fullName: 'Health & Family Welfare Board',
      sector: 'Medical & Public Health',
      monogram: 'MED',
      accentBg: '#0f766e',
      accentText: '#ffffff',
      bannerFrom: '#111c1b',
      bannerTo: '#13312e',
      borderTint: '#115e59',
      icon: 'health',
    },
  },
  {
    rx: /\b(sbi|ibps|rbi|nabard|bank|banking|lic|insurance|niacl|uiicl|sidbi|sebi|pnb|bob|canara)\b/i,
    profile: {
      key: 'banking',
      shortName: 'BANKING & FINANCE',
      fullName: 'Banking & Financial Recruitment',
      sector: 'Public Sector Banks & Insurance',
      monogram: 'BNK',
      accentBg: '#0369a1',
      accentText: '#ffffff',
      bannerFrom: '#111821',
      bannerTo: '#0f2940',
      borderTint: '#075985',
      icon: 'bank',
    },
  },
  {
    rx: /\b(iocl|ongc|bpcl|hpcl|gail|coal\s*india|ecl|sail|bhel|hal|bel|drdo|isro|dcl\b|psu)\b/i,
    profile: {
      key: 'psu-industry',
      shortName: 'PSU & TECHNICAL',
      fullName: 'Public Sector Undertaking',
      sector: 'Engineering & Energy PSU',
      monogram: 'PSU',
      accentBg: '#c2410c',
      accentText: '#ffffff',
      bannerFrom: '#191716',
      bannerTo: '#2c1c13',
      borderTint: '#7c2d12',
      icon: 'fuel',
    },
  },
  {
    rx: /\b(upsc|ias|ips|ifs|capf|epfo)\b/i,
    profile: {
      key: 'upsc',
      shortName: 'UPSC',
      fullName: 'Union Public Service Commission',
      sector: 'All-India Civil Services',
      monogram: 'UPSC',
      accentBg: '#a16207',
      accentText: '#ffffff',
      bannerFrom: '#181611',
      bannerTo: '#2b2312',
      borderTint: '#713f12',
      icon: 'award',
    },
  },
  {
    rx: /\b(ssc|cgl|chsl|mts|gd\s*constable|staff selection)\b/i,
    profile: {
      key: 'ssc',
      shortName: 'SSC',
      fullName: 'Staff Selection Commission',
      sector: 'Central Govt. Recruitment',
      monogram: 'SSC',
      accentBg: '#4338ca',
      accentText: '#ffffff',
      bannerFrom: '#15141e',
      bannerTo: '#1f1e3f',
      borderTint: '#312e81',
      icon: 'building',
    },
  },
  {
    rx: /\b(high court|supreme court|district court|judicial|judiciary|court|law|legal|advocate)\b/i,
    profile: {
      key: 'judiciary',
      shortName: 'JUDICIARY',
      fullName: 'Court & Legal Services',
      sector: 'Judicial Recruitment',
      monogram: 'LAW',
      accentBg: '#6d28d9',
      accentText: '#ffffff',
      bannerFrom: '#17151f',
      bannerTo: '#281d42',
      borderTint: '#4c1d95',
      icon: 'scale',
    },
  },
  {
    rx: /\b(wbssc|tet\b|ctet|teacher|school|university|college|professor|faculty|iit|iim|nit|jadavpur|cu\b|education|kvs|nvs|ugc|ncert)\b/i,
    profile: {
      key: 'education',
      shortName: 'TEACHING & EXAMS',
      fullName: 'Education & Academic Board',
      sector: 'Schools & Universities',
      monogram: 'EDU',
      accentBg: '#047857',
      accentText: '#ffffff',
      bannerFrom: '#111a16',
      bannerTo: '#112e24',
      borderTint: '#065f46',
      icon: 'book',
    },
  },
  {
    rx: /\b(software|developer|engineer|it job|cloud|react|data|analyst|private|corporate|turing|paybridge|broadlink|fintech|startup|infosys|tcs|wipro|cognizant)\b/i,
    profile: {
      key: 'private-tech',
      shortName: 'PRIVATE & TECH',
      fullName: 'Corporate & Engineering Roles',
      sector: 'IT, Cloud & Operations',
      monogram: 'DEV',
      accentBg: '#2563eb',
      accentText: '#ffffff',
      bannerFrom: '#13161d',
      bannerTo: '#17233a',
      borderTint: '#1e3a8a',
      icon: 'cpu',
    },
  },
];

const DEFAULT_JOB_PROFILE: JobOrgProfile = {
  key: 'govt-general',
  shortName: 'GOVT / RECRUITMENT',
  fullName: 'Official Recruitment Notice',
  sector: 'Public Sector & Exams',
  monogram: 'JOB',
  accentBg: '#dc2626',
  accentText: '#ffffff',
  bannerFrom: '#181715',
  bannerTo: '#2a1d19',
  borderTint: '#572822',
  icon: 'building',
};

/**
 * Matches a job title, organization, and summary to a recognizable institutional
 * badge/crest profile so job cards never rely on misleading random stock photos.
 */
export function resolveJobOrgProfile(input: {
  organization?: string | null;
  title?: string;
  department?: string | null;
  summary?: string;
  rawCategory?: string;
}): JobOrgProfile {
  const text = `${input.organization ?? ''} ${input.title ?? ''} ${input.department ?? ''} ${input.rawCategory ?? ''} ${input.summary ?? ''}`;
  for (const entry of JOB_ORG_PROFILES) {
    if (entry.rx.test(text)) {
      const base = entry.profile;
      const orgLabel = (input.organization ?? '').trim();
      if (orgLabel) {
        return {
          ...base,
          fullName: orgLabel,
          monogram: getSpecificMonogram(orgLabel, base.monogram),
        };
      }
      return base;
    }
  }

  const orgLabel = (input.organization ?? '').trim();
  if (orgLabel) {
    return {
      ...DEFAULT_JOB_PROFILE,
      fullName: orgLabel,
      shortName: orgLabel.length <= 16 ? orgLabel.toUpperCase() : DEFAULT_JOB_PROFILE.shortName,
      monogram: getSpecificMonogram(orgLabel, DEFAULT_JOB_PROFILE.monogram),
    };
  }

  return DEFAULT_JOB_PROFILE;
}

function getSpecificMonogram(org: string, fallback: string): string {
  const upper = org.toUpperCase();
  const known = [
    'WBSEDCL',
    'WBSETCL',
    'WBPSC',
    'WBPRB',
    'WBHRB',
    'WBSSC',
    'UPSC',
    'SSC',
    'RRB',
    'RRC',
    'IBPS',
    'SBI',
    'RBI',
    'LIC',
    'IOCL',
    'ONGC',
    'NTPC',
    'BHEL',
    'SAIL',
    'GAIL',
    'ISRO',
    'DRDO',
    'AIIMS',
    'DVC',
    'DCL',
  ];
  for (const abbr of known) {
    if (upper.includes(abbr)) {
      return abbr.length > 4 ? abbr.slice(0, 4) : abbr;
    }
  }
  const words = org
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !['of', 'and', 'the', 'for', 'in', 'wb', 'ltd'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}${words[2]?.[0] ?? ''}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 3).toUpperCase();
  }
  return fallback;
}
