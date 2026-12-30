export type AppLanguage = 'en' | 'bn' | 'hi';

export interface LanguageOption {
  code: AppLanguage;
  shortLabel: string;
  label: string;
  speechLang: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', shortLabel: 'English', label: 'English', speechLang: 'en-IN' },
  { code: 'bn', shortLabel: 'বাংলা', label: 'বাংলা', speechLang: 'bn-IN' },
  { code: 'hi', shortLabel: 'हिन्दी', label: 'हिन्दी', speechLang: 'hi-IN' },
];

export function getSpeechLangCode(lang: AppLanguage): string {
  const match = LANGUAGE_OPTIONS.find((item) => item.code === lang);
  return match?.speechLang ?? 'en-IN';
}

export function buildStoryShareUrl(slug: string): string {
  if (typeof window === 'undefined') return '';
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?story=${encodeURIComponent(slug)}`;
}

export function buildWhatsAppShareHref(headline: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${headline} — QuickNews IN\n${url}`)}`;
}

export function buildFacebookShareHref(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
}

export function buildXShareHref(headline: string, url: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `${headline} — QuickNews IN`
  )}&url=${encodeURIComponent(url)}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below for restricted contexts.
  }

  try {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.left = '-9999px';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(temp);
    return ok;
  } catch {
    return false;
  }
}

export function getGoogleTranslateCookieLang(): AppLanguage {
  if (typeof document === 'undefined') return 'en';
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
  if (!match) return 'en';
  const decoded = decodeURIComponent(match[1]);
  if (decoded.endsWith('/bn')) return 'bn';
  if (decoded.endsWith('/hi')) return 'hi';
  return 'en';
}

function setGoogTransCookie(value: string | null): void {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname;
  const expires = value ? '' : '; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  const cookieVal = value ?? '';

  document.cookie = `googtrans=${cookieVal}; path=/${expires}`;
  if (host && host !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    document.cookie = `googtrans=${cookieVal}; path=/; domain=.${host}${expires}`;
    document.cookie = `googtrans=${cookieVal}; path=/; domain=${host}${expires}`;
  }
}

function triggerGoogleTranslateSelect(targetLang: AppLanguage): boolean {
  const select = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
  if (!select) return false;
  select.value = targetLang;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

/**
 * Switches page language via the free Google Translate Website Element.
 * Preserves the QuickNews IN layout/theme and updates the hidden widget combo box
 * when ready, retrying briefly if the script is still hydrating.
 */
export function applyGoogleTranslateLanguage(lang: AppLanguage): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem('quicknews-lang', lang);
  } catch {
    // Ignore storage errors.
  }

  if (lang === 'en') {
    setGoogTransCookie(null);
  } else {
    setGoogTransCookie(`/en/${lang}`);
  }

  if (triggerGoogleTranslateSelect(lang)) {
    return;
  }

  // Wait briefly for the async Google Translate element script to mount.
  let attempts = 0;
  const maxAttempts = 15;
  const timer = window.setInterval(() => {
    attempts += 1;
    if (triggerGoogleTranslateSelect(lang) || attempts >= maxAttempts) {
      window.clearInterval(timer);
    }
  }, 200);
}

export function getSavedLanguage(): AppLanguage {
  const cookieLang = getGoogleTranslateCookieLang();
  if (cookieLang !== 'en') return cookieLang;
  try {
    const saved = localStorage.getItem('quicknews-lang');
    if (saved === 'bn' || saved === 'hi' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage errors.
  }
  return 'en';
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function pickSpeechVoice(speechLang: string): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const targetLower = speechLang.toLowerCase();
  const basePrefix = targetLower.split('-')[0];

  return (
    voices.find((v) => v.lang.toLowerCase() === targetLower) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${basePrefix}-`)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(basePrefix)) ??
    null
  );
}
