import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  RefreshCw,
  ExternalLink,
  MessageSquare,
  ArrowUp,
  Plus,
  BookmarkPlus,
  AlertCircle,
} from 'lucide-react';
import { fetchRedditFeed, type RedditFetchError } from '../api';
import type {
  InterviewQuestion,
  QuestionCategory,
  RedditFeedResponse,
  RedditPost,
  TaskCategory,
} from '../types';

interface FeedTabProps {
  onAddPostToTask: (title: string, category: TaskCategory, notes: string) => void;
  onSavePostAsQuestion: (q: Omit<InterviewQuestion, 'id' | 'status' | 'notes'>) => void;
}

const PRESET_SUBS: Array<{ sub: string; label: string; tag: TaskCategory }> = [
  { sub: 'leetcode', label: 'r/leetcode', tag: 'DSA' },
  { sub: 'developersIndia', label: 'r/developersIndia', tag: 'General' },
  { sub: 'cscareerquestions', label: 'r/cscareerquestions', tag: 'General' },
  { sub: 'systemdesign', label: 'r/systemdesign', tag: 'System Design' },
  { sub: 'EnglishLearning', label: 'r/EnglishLearning', tag: 'English' },
];

function relativeTime(createdUtc: number): string {
  if (!createdUtc) return '';
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000 - createdUtc));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function mapSubToTaskCategory(sub: string): TaskCategory {
  const s = sub.toLowerCase();
  if (s.includes('english')) return 'English';
  if (s.includes('system')) return 'System Design';
  if (s.includes('leetcode') || s.includes('dsa')) return 'DSA';
  return 'General';
}

function mapSubToQuestionCategory(sub: string): QuestionCategory {
  const s = sub.toLowerCase();
  if (s.includes('system')) return 'System Design';
  if (s.includes('leetcode') || s.includes('dsa')) return 'DSA';
  if (s.includes('career') || s.includes('india')) return 'Behavioral';
  return 'Core CS';
}

export function FeedTab({ onAddPostToTask, onSavePostAsQuestion }: FeedTabProps) {
  const [sub, setSub] = useState('leetcode');
  const [customSub, setCustomSub] = useState('');
  const [sort, setSort] = useState<'hot' | 'new' | 'top'>('hot');
  const [feed, setFeed] = useState<RedditFeedResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; redditUrl: string } | null>(null);

  const loadFeed = useCallback(async (targetSub: string, targetSort: 'hot' | 'new' | 'top') => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRedditFeed(targetSub, targetSort, 12);
      setFeed(data);
    } catch (err) {
      const e = err as RedditFetchError;
      setFeed(null);
      setError({
        message: e.message || `Could not load r/${targetSub}.`,
        redditUrl: e.redditUrl || `https://www.reddit.com/r/${encodeURIComponent(targetSub)}/${targetSort}/`,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(sub, sort);
  }, [sub, sort, loadFeed]);

  const handleCustomSub = (e: FormEvent) => {
    e.preventDefault();
    const clean = customSub.trim().replace(/^r\//i, '');
    if (!clean) return;
    setSub(clean);
    setCustomSub('');
  };

  const handleSaveAsQuestion = (post: RedditPost) => {
    onSavePostAsQuestion({
      title: post.title,
      cat: mapSubToQuestionCategory(post.subreddit),
      diff: 'Medium',
      answer: post.selftext
        ? `${post.selftext}\n\nSource: ${post.permalink}`
        : `Discussion from r/${post.subreddit} (${post.score} upvotes, ${post.numComments} comments).\n\nSource: ${post.permalink}`,
      code: '',
      tip: 'Summarize the key takeaway in 2 clear sentences aloud.',
    });
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Live Reddit Updates</h2>
            <p className="text-xs text-[var(--muted)]">
              Fresh interview discussions, DSA tips, and English Q&amp;As directly from Reddit.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {feed && (
              <span className="badge badge-neutral text-[11px]">
                {feed.source === 'oauth' ? 'OAuth API' : 'Public JSON'}
                {feed.cached ? ' · cached' : ''}
              </span>
            )}
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => void loadFeed(sub, sort)}
              disabled={loading}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_SUBS.map((p) => (
            <button
              key={p.sub}
              type="button"
              className="chip"
              aria-pressed={sub.toLowerCase() === p.sub.toLowerCase()}
              onClick={() => setSub(p.sub)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between">
          <div className="flex items-center gap-1.5" role="group" aria-label="Sort posts">
            {(['hot', 'new', 'top'] as const).map((s) => (
              <button
                key={s}
                type="button"
                className="chip capitalize"
                aria-pressed={sort === s}
                onClick={() => setSort(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomSub} className="flex items-center gap-2 sm:w-72">
            <input
              type="text"
              className="field-input text-xs py-1"
              value={customSub}
              onChange={(e) => setCustomSub(e.target.value)}
              placeholder="Custom subreddit (e.g., node)"
              aria-label="Custom subreddit name"
            />
            <button type="submit" className="btn-secondary text-xs shrink-0">Go</button>
          </form>
        </div>
      </div>

      {loading && (
        <div className="surface-card p-8 text-center text-sm text-[var(--muted)]">
          Fetching latest posts from r/{sub}...
        </div>
      )}

      {!loading && error && (
        <div role="alert" className="surface-card p-5 space-y-3 border-[var(--warning)]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-[var(--warning)] mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5 min-w-0">
              <h3 className="text-sm font-semibold">Live Reddit feed unavailable right now</h3>
              <p className="text-xs text-[var(--muted)] leading-relaxed">{error.message}</p>
              <div className="rounded-lg bg-[var(--bg)] border border-[var(--border-subtle)] p-3 text-xs space-y-1">
                <p className="font-medium">To enable always-on server fetching:</p>
                <ol className="list-decimal pl-4 space-y-0.5 text-[var(--muted)]">
                  <li>Create a free <strong>script</strong> app at <code>reddit.com/prefs/apps</code></li>
                  <li>Add <code>REDDIT_CLIENT_ID</code> and <code>REDDIT_CLIENT_SECRET</code> to your <code>.env</code></li>
                  <li>Restart <code>npm run dev</code> or <code>npm start</code></li>
                </ol>
              </div>
              <div className="pt-1">
                <a
                  href={error.redditUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary text-xs inline-flex"
                >
                  Open r/{sub} on Reddit <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && feed && (
        <div className="space-y-2.5">
          {feed.posts.length === 0 ? (
            <div className="surface-card p-6 text-center text-xs text-[var(--muted)]">
              No recent posts found in r/{feed.subreddit}.
            </div>
          ) : (
            feed.posts.map((post) => (
              <article key={post.id} className="surface-card p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge badge-primary">r/{post.subreddit}</span>
                      {post.flair && <span className="badge badge-neutral">{post.flair}</span>}
                      <span className="text-xs text-[var(--muted)]">
                        u/{post.author} · {relativeTime(post.createdUtc)}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold leading-snug">
                      <a
                        href={post.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        {post.title}
                      </a>
                    </h3>
                  </div>
                </div>

                {post.selftext && (
                  <p className="text-xs text-[var(--muted)] leading-relaxed line-clamp-3">
                    {post.selftext}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center gap-3 text-xs text-[var(--muted)] tabular">
                    <span className="inline-flex items-center gap-1">
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" /> {post.score}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" /> {post.numComments}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={() =>
                        onAddPostToTask(
                          `Read: ${post.title.slice(0, 90)}`,
                          mapSubToTaskCategory(post.subreddit),
                          post.permalink
                        )
                      }
                    >
                      <Plus className="w-3.5 h-3.5" /> Task
                    </button>
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={() => handleSaveAsQuestion(post)}
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" /> Study Bank
                    </button>
                    <a
                      href={post.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost text-xs"
                      aria-label={`Open ${post.title} on Reddit`}
                    >
                      Open <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
