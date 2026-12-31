import { MessageSquare, Send } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  ArticleComment,
  COMMENT_MAX_LENGTH,
  COMMENT_NAME_MAX_LENGTH,
  postArticleComment,
  subscribeArticleComments,
} from '../lib/engagementRtdb';
import { formatPubDate } from '../lib/firebaseRtdb';

interface CommentsSectionProps {
  articleId: string;
  onCountChange?: (count: number) => void;
}

const SAVED_NAME_KEY = 'quicknews-commenter-name-v1';

export function CommentsSection({ articleId, onCountChange }: CommentsSectionProps) {
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState<string>(() => {
    try {
      return localStorage.getItem(SAVED_NAME_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [text, setText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    setLoadError(null);
    setFormError(null);

    const unsubscribe = subscribeArticleComments(
      articleId,
      (nextComments) => {
        setComments(nextComments);
        onCountChange?.(nextComments.length);
        setIsLoading(false);
        setLoadError(null);
      },
      (message) => {
        setLoadError(message);
        setIsLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [articleId, onCountChange]);

  const remainingChars = COMMENT_MAX_LENGTH - text.length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmed = text.trim();
    if (!trimmed) {
      setFormError('Please write a comment before posting.');
      return;
    }
    if (trimmed.length > COMMENT_MAX_LENGTH) {
      setFormError(`Comment must be ${COMMENT_MAX_LENGTH} characters or fewer.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanName = name.trim();
      await postArticleComment(articleId, { name: cleanName, text: trimmed });
      setText('');
      try {
        if (cleanName) {
          localStorage.setItem(SAVED_NAME_KEY, cleanName);
        }
      } catch {
        // Ignore storage errors.
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not post comment right now. Please try again.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="reader-comments"
      aria-label="Reader comments"
      className="mt-10 pt-8 border-t border-[#e4e1d9] dark:border-[#2a2925] scroll-mt-20"
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#dc2626] dark:text-[#fb923c]" />
          <h2 className="font-serif text-xl font-bold text-[#141413] dark:text-[#f5f4f0]">
            Comments
          </h2>
          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold tabular-nums rounded-sm bg-[#f2f0ea] dark:bg-[#1e1d1a] border border-[#e0dcd2] dark:border-[#32302b] text-[#4a4843] dark:text-[#c7c4bc]">
            {comments.length}
          </span>
        </div>
        <span className="text-[11px] text-[#696660] dark:text-[#98958d]">
          Latest first
        </span>
      </div>

      {/* Comment Composer */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-[#f8f7f3] dark:bg-[#151412] border border-[#e4e1d9] dark:border-[#292824] p-4 sm:p-5 space-y-3"
      >
        <div>
          <label
            htmlFor="comment-name"
            className="block text-[11px] font-semibold uppercase tracking-wider text-[#5a5853] dark:text-[#a8a59e] mb-1.5"
          >
            Name <span className="font-normal normal-case">(optional)</span>
          </label>
          <input
            id="comment-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={COMMENT_NAME_MAX_LENGTH}
            placeholder="Reader"
            className="w-full sm:max-w-xs px-3 py-2 text-sm bg-white dark:bg-[#1c1b18] border border-[#dad6cb] dark:border-[#32302b] text-[#141413] dark:text-[#f5f4f0] placeholder:text-[#8c8982] focus:outline-none focus:border-[#dc2626] dark:focus:border-[#fb923c]"
          />
        </div>

        <div>
          <label
            htmlFor="comment-text"
            className="block text-[11px] font-semibold uppercase tracking-wider text-[#5a5853] dark:text-[#a8a59e] mb-1.5"
          >
            Comment
          </label>
          <textarea
            id="comment-text"
            rows={3}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (formError) setFormError(null);
            }}
            maxLength={COMMENT_MAX_LENGTH}
            placeholder="Share your perspective on this story..."
            className="w-full px-3 py-2 text-sm leading-relaxed bg-white dark:bg-[#1c1b18] border border-[#dad6cb] dark:border-[#32302b] text-[#141413] dark:text-[#f5f4f0] placeholder:text-[#8c8982] focus:outline-none focus:border-[#dc2626] dark:focus:border-[#fb923c] resize-y"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[11px] tabular-nums ${
                remainingChars <= 30
                  ? 'text-[#dc2626] dark:text-[#fb923c] font-semibold'
                  : 'text-[#696660] dark:text-[#98958d]'
              }`}
            >
              {text.length}/{COMMENT_MAX_LENGTH} characters
            </span>

            <button
              type="submit"
              disabled={isSubmitting || !text.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white bg-[#dc2626] hover:bg-[#b91c1c] dark:bg-[#dc2626] dark:hover:bg-[#ea580c] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Posting…' : 'Post Comment'}</span>
            </button>
          </div>
        </div>

        {formError && (
          <p role="alert" className="text-xs font-medium text-[#b91c1c] dark:text-[#fca5a5]">
            {formError}
          </p>
        )}
      </form>

      {/* Live Comment List */}
      <div className="mt-5 space-y-3">
        {isLoading ? (
          <div className="py-6 text-center text-xs text-[#696660] dark:text-[#98958d]">
            Loading comments…
          </div>
        ) : loadError ? (
          <div className="py-5 px-4 text-center text-xs text-[#696660] dark:text-[#98958d] bg-[#f8f7f3] dark:bg-[#151412] border border-dashed border-[#dad6cb] dark:border-[#32302b]">
            {loadError}
          </div>
        ) : comments.length === 0 ? (
          <div className="py-6 px-4 text-center bg-[#f8f7f3] dark:bg-[#151412] border border-dashed border-[#dad6cb] dark:border-[#32302b]">
            <p className="text-sm text-[#5a5853] dark:text-[#a8a59e]">
              No comments yet. Be the first reader to comment.
            </p>
          </div>
        ) : (
          comments.map((comment) => {
            const initial = (comment.name.trim().charAt(0) || 'R').toUpperCase();
            const dateLabel = formatPubDate(new Date(comment.createdAt).toISOString());
            return (
              <article
                key={comment.id}
                className="bg-white dark:bg-[#141412] border border-[#e6e3db] dark:border-[#292824] p-4 flex items-start gap-3"
              >
                <div
                  aria-hidden="true"
                  className="w-8 h-8 rounded-[3px] bg-[#f2f0ea] dark:bg-[#22211d] border border-[#dfdacf] dark:border-[#34322d] flex items-center justify-center text-xs font-bold text-[#b91c1c] dark:text-[#fb923c] shrink-0"
                >
                  {initial}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xs font-bold text-[#141413] dark:text-[#f5f4f0] truncate">
                      {comment.name}
                    </p>
                    {dateLabel && (
                      <time
                        dateTime={new Date(comment.createdAt).toISOString()}
                        className="text-[11px] text-[#696660] dark:text-[#98958d] tabular-nums shrink-0"
                      >
                        {dateLabel}
                      </time>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#2c2b28] dark:text-[#dedbd3] whitespace-pre-wrap break-words">
                    {comment.text}
                  </p>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
