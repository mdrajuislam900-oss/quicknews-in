import { CheckCircle2, ChevronDown, ChevronUp, Database, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatRelativeTime,
  isFirebaseConfigured,
  publishDraft,
} from '../lib/firebaseRtdb';
import { ARTICLE_CATEGORIES, Article, ArticleCategory, DraftArticle } from '../types/news';

interface AdminDraftDrawerProps {
  isOpen: boolean;
  drafts: DraftArticle[];
  onClose: () => void;
  onDraftPublished: (article: Article, publishedDraftId: string) => void;
}

export function AdminDraftDrawer({
  isOpen,
  drafts,
  onClose,
  onDraftPublished,
}: AdminDraftDrawerProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [category, setCategory] = useState<ArticleCategory>('India');
  const [highlightsText, setHighlightsText] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  const firebaseLive = isFirebaseConfigured();

  // Select first available draft when opened or after publishing.
  useEffect(() => {
    if (!isOpen) return;
    const active = drafts.find((d) => d.id === selectedId) ?? drafts[0];
    if (active) {
      setSelectedId(active.id);
      setHeadline(active.headline);
      setSummary(active.summary);
      setCategory(active.category);
      setHighlightsText(active.highlights.join('\n'));
    }
  }, [isOpen, drafts, selectedId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeDraft = drafts.find((d) => d.id === selectedId);

  const handleSelectDraft = (draft: DraftArticle) => {
    setSelectedId(draft.id);
    setHeadline(draft.headline);
    setSummary(draft.summary);
    setCategory(draft.category);
    setHighlightsText(draft.highlights.join('\n'));
    setFeedback(null);
  };

  const handlePublish = async () => {
    if (!activeDraft || !headline.trim()) return;
    setIsPublishing(true);
    setFeedback(null);

    const parsedHighlights = highlightsText
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);

    const result = await publishDraft(
      activeDraft,
      {
        headline,
        summary,
        category,
        highlights: parsedHighlights.length > 0 ? parsedHighlights : activeDraft.highlights,
      },
      drafts
    );

    setIsPublishing(false);

    if (result.error) {
      setFeedback({
        type: 'error',
        message: result.error,
      });
      return;
    }

    onDraftPublished(result.article, activeDraft.id);
    setFeedback({
      type: result.syncedToFirebase ? 'success' : 'info',
      message: result.syncedToFirebase
        ? 'Published live to Firebase Realtime Database under /articles.'
        : 'Published to your live local preview feed. Connect VITE_FIREBASE_DATABASE_URL on Vercel to push straight to Firebase.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Editorial draft preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl h-full bg-[#fcfcfa] dark:bg-[#121210] border-l border-[#e4e1d9] dark:border-[#2a2925] flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#e4e1d9] dark:border-[#2a2925] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#141413] dark:text-[#f5f4f0]">
              Editorial Draft Review
            </h2>
            <p className="text-xs text-[#5a5853] dark:text-[#a8a59e] mt-0.5 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              {firebaseLive
                ? 'Connected to Firebase Realtime Database'
                : 'Preview mode (localStorage fallback active)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close draft review"
            className="w-9 h-9 inline-flex items-center justify-center text-[#474540] dark:text-[#b5b2aa] hover:bg-[#f0eee8] dark:hover:bg-[#1f1e1b] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {feedback && (
            <div
              className={`p-3.5 text-sm border flex items-start gap-2.5 ${
                feedback.type === 'error'
                  ? 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b] dark:border-[#7f1d1d] dark:bg-[#2a1212] dark:text-[#fca5a5]'
                  : 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534] dark:border-[#14532d] dark:bg-[#102418] dark:text-[#86efac]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feedback.message}</span>
            </div>
          )}

          {drafts.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-[#d5d1c6] dark:border-[#32302b]">
              <p className="font-serif text-lg text-[#141413] dark:text-[#f2f1ed]">
                All queued drafts have been published.
              </p>
              <p className="text-xs text-[#5a5853] dark:text-[#a8a59e] mt-1">
                New automation drafts added under <code className="font-mono">/drafts</code> will appear here automatically.
              </p>
            </div>
          ) : (
            <>
              {/* Draft Queue Selector */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5a5853] dark:text-[#a8a59e] mb-2.5">
                  Pending Drafts ({drafts.length})
                </p>
                <div className="divide-y divide-[#e4e1d9] dark:divide-[#2a2925] border border-[#e4e1d9] dark:border-[#2a2925]">
                  {drafts.map((draft) => {
                    const isSelected = draft.id === selectedId;
                    return (
                      <button
                        key={draft.id}
                        type="button"
                        onClick={() => handleSelectDraft(draft)}
                        className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#f4f2ec] dark:bg-[#1d1c19]'
                            : 'hover:bg-[#f9f8f5] dark:hover:bg-[#171614]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs mb-1">
                          <span className="font-semibold text-[#b91c1c] dark:text-[#f87171]">
                            {draft.category}
                          </span>
                          <span className="text-[#696660] dark:text-[#98958d]">
                            {formatRelativeTime(draft.generatedAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#141413] dark:text-[#f2f1ed] line-clamp-1">
                          {draft.headline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editor Form */}
              {activeDraft && (
                <div className="space-y-4 pt-2">
                  <p className="text-xs text-[#696660] dark:text-[#98958d]">
                    Source note: {activeDraft.sourceNote}
                  </p>

                  <div>
                    <label
                      htmlFor="draft-headline"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5"
                    >
                      Headline
                    </label>
                    <input
                      id="draft-headline"
                      type="text"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-serif font-bold bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#b91c1c]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="draft-category"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5"
                      >
                        Category
                      </label>
                      <select
                        id="draft-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value as ArticleCategory)}
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#b91c1c]"
                      >
                        {ARTICLE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5">
                        Dateline
                      </span>
                      <div className="px-3 py-2.5 text-sm bg-[#f5f4ef] dark:bg-[#171614] border border-[#e4e1d9] dark:border-[#2a2925] text-[#5a5853] dark:text-[#a8a59e]">
                        {activeDraft.location} · {activeDraft.readingTimeMinutes} min read
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="draft-summary"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5"
                    >
                      Excerpt / Summary
                    </label>
                    <textarea
                      id="draft-summary"
                      rows={3}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      className="w-full px-3 py-2 text-sm leading-relaxed bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#b91c1c]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="draft-highlights"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#474540] dark:text-[#c7c4bc] mb-1.5"
                    >
                      Key Highlights (One per line)
                    </label>
                    <textarea
                      id="draft-highlights"
                      rows={4}
                      value={highlightsText}
                      onChange={(e) => setHighlightsText(e.target.value)}
                      className="w-full px-3 py-2 text-sm leading-relaxed bg-white dark:bg-[#181715] border border-[#d6d3ca] dark:border-[#34322d] text-[#141413] dark:text-[#f5f4f0] focus:outline-none focus:border-[#b91c1c]"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handlePublish}
                      disabled={isPublishing || !headline.trim()}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      {isPublishing
                        ? 'Publishing...'
                        : firebaseLive
                          ? 'Publish to Firebase'
                          : 'Publish to Live Feed'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Collapsible Firebase & Vercel Setup Guide */}
          <div className="pt-4 border-t border-[#e4e1d9] dark:border-[#2a2925]">
            <button
              type="button"
              onClick={() => setShowSetupGuide((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#5a5853] dark:text-[#a8a59e] hover:text-[#141413] dark:hover:text-[#f2f1ed] cursor-pointer py-1"
            >
              <span>Firebase RTDB & Vercel Setup</span>
              {showSetupGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showSetupGuide && (
              <div className="mt-3 p-4 bg-[#f5f4ef] dark:bg-[#171614] border border-[#e4e1d9] dark:border-[#2a2925] space-y-2.5 text-xs text-[#474540] dark:text-[#c7c4bc]">
                <p>
                  Add these environment variables in your Vercel project settings to connect directly to Firebase Realtime Database:
                </p>
                <pre className="p-3 bg-white dark:bg-[#0f0f0e] border border-[#e4e1d9] dark:border-[#2a2925] font-mono text-[11px] overflow-x-auto leading-relaxed">
{`VITE_FIREBASE_DATABASE_URL="https://YOUR-PROJECT-rtdb.asia-southeast1.firebasedatabase.app"
VITE_FIREBASE_AUTH_TOKEN=""  # Optional for restricted write rules
VITE_ADSENSE_CLIENT_ID=""    # Optional ca-pub-XXXXXXXXXXXXXXXX`}
                </pre>
                <p>
                  Expected RTDB nodes: <code className="font-mono">/articles/{"{id}"}</code> for news stories, <code className="font-mono">/jobs/{"{id}"}</code> for active recruitment listings, <code className="font-mono">/live_scores/{"{id}"}</code> for cricket &amp; IPL scores, and <code className="font-mono">/drafts/{"{id}"}</code> for incoming AI-generated drafts.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
