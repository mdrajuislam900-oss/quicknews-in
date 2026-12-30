import { Globe, Moon, Search, Sun, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { formatEditionDate } from '../lib/firebaseRtdb';
import { AppLanguage, LANGUAGE_OPTIONS } from '../lib/shareAndSpeech';
import { CATEGORIES, NewsCategory } from '../types/news';
import { QuickNewsLogo } from './QuickNewsLogo';

interface HeaderProps {
  activeCategory: NewsCategory;
  onSelectCategory: (category: NewsCategory) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isSearchOpen: boolean;
  onToggleSearch: () => void;
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function Header({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  isSearchOpen,
  onToggleSearch,
  language,
  onChangeLanguage,
  isDark,
  onToggleTheme,
}: HeaderProps) {
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const editionDate = formatEditionDate();

  useEffect(() => {
    if (isSearchOpen && mobileInputRef.current) {
      mobileInputRef.current.focus();
    }
  }, [isSearchOpen]);

  const renderLanguageSwitcher = (compact = false) => (
    <div
      role="group"
      aria-label="Select reading language"
      className={`inline-flex items-center border border-[#dcd8ce] dark:border-[#2e2c27] bg-[#f4f2ec] dark:bg-[#171614] rounded-[3px] p-0.5 notranslate ${
        compact ? 'text-[11px]' : 'text-[11.5px]'
      }`}
    >
      <Globe
        aria-hidden="true"
        className="w-3 h-3 text-[#696660] dark:text-[#98958d] mx-1.5 shrink-0 hidden sm:block"
      />
      {LANGUAGE_OPTIONS.map((opt) => {
        const isSelected = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => onChangeLanguage(opt.code)}
            aria-pressed={isSelected}
            className={`px-2 py-1 rounded-[2px] leading-none transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
              isSelected
                ? 'bg-[#141413] text-white font-semibold dark:bg-[#f5f4f0] dark:text-[#141413]'
                : 'text-[#4a4843] dark:text-[#b5b2aa] font-medium hover:text-[#141413] dark:hover:text-[#f5f4f0]'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 bg-[#fcfcfa]/95 dark:bg-[#0f0f0e]/95 backdrop-blur-sm border-b border-[#e4e1d9] dark:border-[#2a2925]">
      {/* Masthead Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[84px] sm:h-[104px] flex items-center justify-between gap-3 sm:gap-4">
        {/* Left: Live Date + Language Toggle on Desktop */}
        <div className="hidden md:flex flex-col items-start gap-2 min-w-0 flex-1">
          <time
            dateTime={new Date().toISOString().slice(0, 10)}
            className="text-[11.5px] font-medium text-[#5a5853] dark:text-[#a8a59e] whitespace-nowrap tabular-nums"
          >
            {editionDate}
          </time>
          {renderLanguageSwitcher()}
        </div>

        {/* Center: QuickNews IN Modern Inline SVG Logo (routes back to homepage) */}
        <button
          type="button"
          onClick={() => {
            onSelectCategory('Top News');
            onSearchChange('');
            if (window.location.search) {
              window.history.replaceState({}, '', window.location.pathname);
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="group whitespace-nowrap shrink-0 cursor-pointer rounded-md p-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] notranslate"
          aria-label="QuickNews IN Home"
        >
          <QuickNewsLogo variant="full" />
        </button>

        {/* Right: Search Toggle (mobile/tablet) & Theme Toggle */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 flex-1 shrink-0">
          <button
            type="button"
            onClick={onToggleSearch}
            aria-label={isSearchOpen ? 'Close search' : 'Search articles'}
            aria-expanded={isSearchOpen}
            className="lg:hidden w-10 h-10 inline-flex items-center justify-center text-[#141413] dark:text-[#f2f1ed] hover:bg-[#f0eee8] dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91c1c]"
          >
            {isSearchOpen ? <X className="w-[18px] h-[18px]" /> : <Search className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 inline-flex items-center justify-center text-[#141413] dark:text-[#f2f1ed] hover:bg-[#f0eee8] dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91c1c]"
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>
        </div>
      </div>

      {/* Mobile Language Toggle Strip */}
      <div className="md:hidden border-t border-[#e4e1d9] dark:border-[#2a2925] bg-[#f8f7f3] dark:bg-[#131311] px-4 py-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#696660] dark:text-[#98958d] notranslate">
          Language
        </span>
        {renderLanguageSwitcher(true)}
      </div>

      {/* Expandable Mobile/Tablet Search Bar */}
      {isSearchOpen && (
        <div className="lg:hidden border-t border-[#e4e1d9] dark:border-[#2a2925] bg-[#f7f6f2] dark:bg-[#151513]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2.5">
            <Search className="w-4 h-4 text-[#6d6a64] dark:text-[#96938c] shrink-0" />
            <input
              ref={mobileInputRef}
              type="text"
              inputMode="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Top News, WB, Jobs, India, Global..."
              aria-label="Search news articles"
              className="w-full bg-transparent text-sm text-[#141413] dark:text-[#f2f1ed] placeholder:text-[#76746e] dark:placeholder:text-[#86837c] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="w-7 h-7 inline-flex items-center justify-center rounded-sm text-[#5a5853] dark:text-[#a8a59e] hover:bg-[#e8e5dd] dark:hover:bg-[#24231f] hover:text-[#141413] dark:hover:text-[#f2f1ed] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category Navigation Bar + Always-Visible Desktop Public Search */}
      <nav
        aria-label="News categories"
        className="border-t border-[#e4e1d9] dark:border-[#2a2925] bg-[#fcfcfa] dark:bg-[#0f0f0e]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 h-11">
          <div className="flex items-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar h-full min-w-0 flex-1">
            {CATEGORIES.map((category) => {
              const isActive = activeCategory === category;
              const isPriorityDesk =
                category === 'WB' || category === 'Jobs' || category === 'Global';
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  className={`relative h-full inline-flex items-center gap-1 text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                    isActive
                      ? 'font-bold text-[#dc2626] dark:text-[#fb923c]'
                      : isPriorityDesk
                        ? 'font-semibold text-[#1f1e1c] dark:text-[#e5e3dc] hover:text-[#dc2626] dark:hover:text-[#fb923c]'
                        : 'font-medium text-[#4a4843] dark:text-[#b5b2aa] hover:text-[#141413] dark:hover:text-[#f5f4f0]'
                  }`}
                >
                  {category}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-[#dc2626] to-[#ea580c]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Desktop inline real-time search input with Clear (X) */}
          <div className="hidden lg:flex items-center w-56 xl:w-64 shrink-0 h-8 px-2.5 gap-2 rounded-[3px] border border-[#dcd8ce] dark:border-[#2e2c27] bg-[#f4f2ec] dark:bg-[#171614] focus-within:border-[#dc2626] dark:focus-within:border-[#fb923c] transition-colors">
            <Search className="w-3.5 h-3.5 text-[#6d6a64] dark:text-[#96938c] shrink-0" />
            <input
              type="text"
              inputMode="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search news, WB, jobs..."
              aria-label="Search news across all categories"
              className="w-full min-w-0 bg-transparent text-xs text-[#141413] dark:text-[#f2f1ed] placeholder:text-[#76746e] dark:placeholder:text-[#86837c] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                title="Clear search"
                className="p-0.5 text-[#5a5853] dark:text-[#a8a59e] hover:text-[#dc2626] dark:hover:text-[#fb923c] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
