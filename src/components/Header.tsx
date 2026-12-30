import { Moon, Search, Sun, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { formatEditionDate } from '../lib/firebaseRtdb';
import { CATEGORIES, NewsCategory } from '../types/news';
import { QuickNewsLogo } from './QuickNewsLogo';

interface HeaderProps {
  activeCategory: NewsCategory;
  onSelectCategory: (category: NewsCategory) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  isSearchOpen: boolean;
  onToggleSearch: () => void;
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
  isDark,
  onToggleTheme,
}: HeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const editionDate = formatEditionDate();

  useEffect(() => {
    if (isSearchOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isSearchOpen]);

  return (
    <header className="sticky top-0 z-40 bg-[#fcfcfa]/95 dark:bg-[#0f0f0e]/95 backdrop-blur-sm border-b border-[#e4e1d9] dark:border-[#2a2925]">
      {/* Masthead Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[84px] sm:h-[104px] flex items-center justify-between gap-3 sm:gap-4">
        {/* Left: Live Date Indicator (hidden on very small mobile to protect logo space) */}
        <div className="hidden md:flex items-center min-w-0 flex-1">
          <time
            dateTime={new Date().toISOString().slice(0, 10)}
            className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e] whitespace-nowrap tabular-nums"
          >
            {editionDate}
          </time>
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
          className="group whitespace-nowrap shrink-0 cursor-pointer rounded-md p-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          aria-label="QuickNews IN Home"
        >
          <QuickNewsLogo variant="full" />
        </button>

        {/* Right: Search & Theme Toggle */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 flex-1 shrink-0">
          <button
            type="button"
            onClick={onToggleSearch}
            aria-label={isSearchOpen ? 'Close search' : 'Search articles'}
            aria-expanded={isSearchOpen}
            className="w-10 h-10 inline-flex items-center justify-center text-[#141413] dark:text-[#f2f1ed] hover:bg-[#f0eee8] dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b91c1c]"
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

      {/* Expandable Inline Search Bar */}
      {isSearchOpen && (
        <div className="border-t border-[#e4e1d9] dark:border-[#2a2925] bg-[#f7f6f2] dark:bg-[#151513]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
            <Search className="w-4 h-4 text-[#6d6a64] dark:text-[#96938c] shrink-0" />
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search headlines, topics, cities, or authors..."
              aria-label="Search news articles"
              className="w-full bg-transparent text-sm text-[#141413] dark:text-[#f2f1ed] placeholder:text-[#76746e] dark:placeholder:text-[#86837c] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-xs font-medium text-[#5a5853] dark:text-[#a8a59e] hover:text-[#141413] dark:hover:text-[#f2f1ed] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category Navigation Bar */}
      <nav
        aria-label="News categories"
        className="border-t border-[#e4e1d9] dark:border-[#2a2925] overflow-x-auto no-scrollbar bg-[#fcfcfa] dark:bg-[#0f0f0e]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center lg:justify-center gap-4 sm:gap-5 lg:gap-6 h-11">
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
      </nav>
    </header>
  );
}
