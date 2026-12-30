import { CATEGORIES, NewsCategory } from '../types/news';
import { LegalPageId } from './LegalModal';
import { QuickNewsLogo } from './QuickNewsLogo';

interface FooterProps {
  onSelectCategory: (category: NewsCategory) => void;
  onOpenLegal: (page: LegalPageId) => void;
  onOpenAdmin: () => void;
  draftCount: number;
}

const LEGAL_LINKS: { id: LegalPageId; label: string }[] = [
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact Us' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms & Conditions' },
  { id: 'disclaimer', label: 'Disclaimer' },
];

export function Footer({
  onSelectCategory,
  onOpenLegal,
  onOpenAdmin,
  draftCount,
}: FooterProps) {
  return (
    <footer className="mt-16 border-t border-[#e4e1d9] dark:border-[#2a2925] bg-[#f4f2ec] dark:bg-[#121210]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-11">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-9 border-b border-[#dedad0] dark:border-[#2a2925]">
          {/* Brand & Mission */}
          <div className="md:col-span-4 space-y-3.5">
            <button
              type="button"
              onClick={() => {
                onSelectCategory('Top News');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-left cursor-pointer hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded-md"
              aria-label="QuickNews IN Home"
            >
              <QuickNewsLogo variant="full" />
            </button>
            <p className="text-sm leading-relaxed text-[#524f4a] dark:text-[#a8a59e] max-w-sm">
              Clear, concise coverage of Indian politics, West Bengal updates, active recruitment notices, economy, technology, sport, and culture.
            </p>
          </div>

          {/* News Sections */}
          <nav aria-label="Footer news sections" className="md:col-span-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#141413] dark:text-[#f2f1ed] mb-4">
              Sections
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-sm">
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    onSelectCategory(category);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-left text-[#474540] dark:text-[#b5b2aa] hover:text-[#dc2626] dark:hover:text-[#fb923c] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {category}
                </button>
              ))}
            </div>
          </nav>

          {/* Dedicated Legal & Info Column (Google AdSense Compliant) */}
          <nav aria-label="Legal and information" className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#141413] dark:text-[#f2f1ed] mb-4">
              Legal &amp; Info
            </h3>
            <ul className="space-y-2.5 text-sm">
              {LEGAL_LINKS.map((link) => (
                <li key={link.id}>
                  <button
                    type="button"
                    onClick={() => onOpenLegal(link.id)}
                    className="text-left text-[#474540] dark:text-[#b5b2aa] hover:text-[#dc2626] dark:hover:text-[#fb923c] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Bottom Bar: Copyright, Draft Preview & Subtle Social Media Icons */}
        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#696660] dark:text-[#8f8c85]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <p>© 2026 QuickNews IN. All rights reserved.</p>
            <span aria-hidden="true" className="hidden sm:inline text-[#c5c1b7] dark:text-[#3d3b35]">
              ·
            </span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="underline decoration-[#c8c4b9] dark:decoration-[#3f3d37] underline-offset-4 hover:text-[#141413] dark:hover:text-[#f2f1ed] transition-colors cursor-pointer whitespace-nowrap"
            >
              Draft Preview{draftCount > 0 ? ` (${draftCount})` : ''}
            </button>
          </div>

          {/* Subtle Social Media Placeholder Icons (replace href with official QuickNews IN URLs) */}
          <div className="flex items-center gap-2.5" aria-label="Social media channels">
            <a
              href="https://www.facebook.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="QuickNews IN on Facebook"
              title="Facebook"
              className="w-8 h-8 inline-flex items-center justify-center rounded-sm border border-[#d6d2c7] dark:border-[#2f2d28] text-[#524f4a] dark:text-[#a8a59e] hover:text-[#1877f2] hover:border-[#1877f2]/40 dark:hover:text-[#60a5fa] dark:hover:border-[#60a5fa]/40 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.5v3h2.7V21h3.3z" />
              </svg>
            </a>

            <a
              href="https://www.youtube.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="QuickNews IN on YouTube"
              title="YouTube"
              className="w-8 h-8 inline-flex items-center justify-center rounded-sm border border-[#d6d2c7] dark:border-[#2f2d28] text-[#524f4a] dark:text-[#a8a59e] hover:text-[#dc2626] hover:border-[#dc2626]/40 dark:hover:text-[#f87171] dark:hover:border-[#f87171]/40 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
              </svg>
            </a>

            <a
              href="https://whatsapp.com/channel/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="QuickNews IN WhatsApp Channel"
              title="WhatsApp Channel"
              className="w-8 h-8 inline-flex items-center justify-center rounded-sm border border-[#d6d2c7] dark:border-[#2f2d28] text-[#524f4a] dark:text-[#a8a59e] hover:text-[#16a34a] hover:border-[#16a34a]/40 dark:hover:text-[#4ade80] dark:hover:border-[#4ade80]/40 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M12 2.2a9.8 9.8 0 0 0-8.4 14.9L2.2 22l5-1.3A9.8 9.8 0 1 0 12 2.2zm0 17.9a8.1 8.1 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3a8.1 8.1 0 1 1 6.8 3.7zm4.5-6.1c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-2-1.2 7.4 7.4 0 0 1-1.4-1.7c-.1-.2 0-.4.1-.5l.4-.4c.1-.1.2-.3.2-.4 0-.1 0-.3-.1-.4l-.7-1.8c-.2-.4-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3a2.6 2.6 0 0 0-.8 1.9c0 1.1.8 2.2.9 2.3.1.2 1.6 2.5 3.9 3.4 1.9.8 2.3.6 2.7.6a2.3 2.3 0 0 0 1.5-1.1 1.9 1.9 0 0 0 .1-1.1c-.1-.1-.2-.2-.5-.3z" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
