import {
  Award,
  BookOpen,
  Building2,
  Cpu,
  Flame,
  Landmark,
  Scale,
  ShieldCheck,
  Stethoscope,
  TrainFront,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { JobOrgProfile, resolveJobOrgProfile } from '../lib/jobOrgBranding';

interface JobOrgVisualProps {
  organization?: string | null;
  title?: string;
  department?: string | null;
  summary?: string;
  rawCategory?: string;
  logoUrl?: string | null;
  variant?: 'banner' | 'badge';
  className?: string;
}

function OrgIcon({ icon, className }: { icon: JobOrgProfile['icon']; className?: string }) {
  switch (icon) {
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'bolt':
      return <Zap className={className} />;
    case 'train':
      return <TrainFront className={className} />;
    case 'health':
      return <Stethoscope className={className} />;
    case 'bank':
      return <Landmark className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'scale':
      return <Scale className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'fuel':
      return <Flame className={className} />;
    case 'building':
    default:
      return <Building2 className={className} />;
  }
}

/**
 * Displays an organization's official logo (if supplied & valid) or a crisp,
 * recognizable institutional crest/banner tailored to Indian & WB recruiters.
 * Prevents showing misleading random photos (like trains/laptops) on job cards.
 */
export function JobOrgVisual({
  organization,
  title,
  department,
  summary,
  rawCategory,
  logoUrl,
  variant = 'banner',
  className = '',
}: JobOrgVisualProps) {
  const profile = resolveJobOrgProfile({
    organization,
    title,
    department,
    summary,
    rawCategory,
  });
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setLogoFailed(false);
  }, [logoUrl]);

  const showLogoImg = Boolean(logoUrl && /^https?:\/\//i.test(logoUrl) && !logoFailed);

  if (variant === 'badge') {
    return (
      <div
        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 overflow-hidden border shadow-sm ${className}`}
        style={{
          backgroundColor: showLogoImg ? '#ffffff' : profile.accentBg,
          borderColor: showLogoImg ? '#e4e1d9' : profile.borderTint,
          color: profile.accentText,
        }}
        title={profile.fullName}
      >
        {showLogoImg ? (
          <img
            src={logoUrl!}
            alt={`${profile.fullName} logo`}
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="w-full h-full object-contain p-1.5"
          />
        ) : (
          <div className="flex flex-col items-center justify-center leading-none">
            <OrgIcon icon={profile.icon} className="w-4 h-4 mb-0.5 opacity-95" />
            <span className="text-[9px] font-extrabold tracking-tight">
              {profile.monogram}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative w-full aspect-[16/9] overflow-hidden flex flex-col justify-between p-5 border-b ${className}`}
      style={{
        background: `linear-gradient(135deg, ${profile.bannerFrom} 0%, ${profile.bannerTo} 100%)`,
        borderColor: profile.borderTint,
      }}
    >
      {/* Subtle geometric crest lines */}
      <svg
        viewBox="0 0 360 200"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
        aria-hidden="true"
      >
        <circle cx="310" cy="40" r="88" stroke="#ffffff" strokeWidth="1" fill="none" />
        <circle cx="310" cy="40" r="56" stroke={profile.accentBg} strokeWidth="1.2" fill="none" />
        <line x1="0" y1="158" x2="360" y2="158" stroke="#ffffff" strokeWidth="0.6" />
        <line x1="24" y1="0" x2="24" y2="200" stroke="#ffffff" strokeWidth="0.5" />
      </svg>

      {/* Top row: Sector tag & monogram crest */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-[0.12em]"
          style={{
            backgroundColor: `${profile.accentBg}2e`,
            color: '#f8fafc',
            border: `1px solid ${profile.accentBg}80`,
          }}
        >
          <OrgIcon icon={profile.icon} className="w-3 h-3" />
          <span>{profile.shortName}</span>
        </span>

        <span className="text-[10px] font-mono font-medium uppercase tracking-widest text-white/60">
          {profile.sector}
        </span>
      </div>

      {/* Bottom row: Official logo / emblem + organization title */}
      <div className="relative z-10 flex items-center gap-3.5">
        <div
          className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 overflow-hidden shadow-lg border"
          style={{
            backgroundColor: showLogoImg ? '#ffffff' : profile.accentBg,
            borderColor: showLogoImg ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.22)',
            color: profile.accentText,
          }}
        >
          {showLogoImg ? (
            <img
              src={logoUrl!}
              alt={`${profile.fullName} logo`}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="w-full h-full object-contain p-1.5"
            />
          ) : (
            <div className="flex flex-col items-center justify-center leading-none">
              <OrgIcon icon={profile.icon} className="w-5 h-5 mb-1 opacity-95" />
              <span className="text-[10px] font-extrabold tracking-tight">
                {profile.monogram}
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <p className="font-serif text-lg sm:text-xl font-bold text-white leading-tight line-clamp-2">
            {profile.fullName}
          </p>
          {department && (
            <p className="mt-0.5 text-xs text-white/75 truncate">
              {department}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
