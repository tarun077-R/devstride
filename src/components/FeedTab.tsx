import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  RefreshCw,
  ExternalLink,
  MessageSquare,
  ArrowUp,
  Plus,
  BookmarkPlus,
  AlertCircle,
  Code2,
  Clock,
} from 'lucide-react';
import {
  fetchDevtoFeed,
  fetchHnFeed,
  fetchLeetCodeDaily,
  fetchRedditFeed,
  type RedditFetchError,
} from '../api';
import type {
  DevtoPost,
  HnPost,
  InterviewQuestion,
  LeetCodeDailyChallenge,
  QuestionCategory,
  RedditFeedResponse,
  RedditPost,
  TaskCategory,
} from '../types';

interface FeedTabProps {
  onAddPostToTask: (title: string, category: TaskCategory, notes: string) => void;
  onSavePostAsQuestion: (q: Omit<InterviewQuestion, 'id' | 'status' | 'notes'>) => void;
}

type FeedSource = 'discover' | 'hn' | 'devto' | 'reddit';

const PRESET_SUBS: Array<{ sub: string; label: string }> = [
  { sub: 'leetcode', label: 'r/leetcode' },
  { sub: 'developersIndia', label: 'r/developersIndia' },
  { sub: 'cscareerquestions', label: 'r/cscareerquestions' },
  { sub: 'systemdesign', label: 'r/systemdesign' },
  { sub: 'EnglishLearning', label: 'r/EnglishLearning' },
];

const DEVTO_TAGS = ['interview', 'javascript', 'systemdesign', 'career', 'algorithms'];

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
  const [source, setSource] = useState<FeedSource>('discover');

  // LeetCode Daily
  const [daily, setDaily] = useState<LeetCodeDailyChallenge | null>(null);
  const [dailyError, setDailyError] = useState('');

  // Hacker News
  const [hnPosts, setHnPosts] = useState<HnPost[]>([]);

  // Dev.to
  const [devtoTag, setDevtoTag] = useState('interview');
  const [devtoPosts, setDevtoPosts] = useState<DevtoPost[]>([]);

  // Reddit
  const [sub, setSub] = useState('leetcode');
  const [customSub, setCustomSub] = useState('');
  const [sort, setSort] = useState<'hot' | 'new' | 'top'>('hot');
  const [redditFeed, setRedditFeed] = useState<RedditFeedResponse | null>(null);
  const [redditError, setRedditError] = useState<{ message: string; redditUrl: string } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDiscover = useCallback(async () => {
    setLoading(true);
    setError('');
    setDailyError('');
    const [lcRes, devRes] = await Promise.allSettled([
      fetchLeetCodeDaily(),
      fetchDevtoFeed('interview', 6),
    ]);
    if (lcRes.status === 'fulfilled') setDaily(lcRes.value);
    else setDailyError(lcRes.reason instanceof Error ? lcRes.reason.message : 'LeetCode Daily unavailable.');

    if (devRes.status === 'fulfilled') setDevtoPosts(devRes.value);
    else setError('Could not load Dev.to articles right now.');
    setLoading(false);
  }, []);

  const loadHn = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setHnPosts(await fetchHnFeed(12));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Hacker News.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDevto = useCallback(async (tag: string) => {
    setLoading(true);
    setError('');
    try {
      setDevtoPosts(await fetchDevtoFeed(tag, 10));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Dev.to.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReddit = useCallback(async (targetSub: string, targetSort: 'hot' | 'new' | 'top') => {
    setLoading(true);
    setRedditError(null);
    try {
      setRedditFeed(await fetchRedditFeed(targetSub, targetSort, 12));
    } catch (err) {
      const e = err as RedditFetchError;
      setRedditFeed(null);
      setRedditError({
        message: e.message || `Could not load r/${targetSub}.`,
        redditUrl: e.redditUrl || `https://www.reddit.com/r/${encodeURIComponent(targetSub)}/${targetSort}/`,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (source === 'discover') void loadDiscover();
    else if (source === 'hn') void loadHn();
    else if (source === 'devto') void loadDevto(devtoTag);
    else void loadReddit(sub, sort);
  }, [source, devtoTag, sub, sort, loadDiscover, loadHn, loadDevto, loadReddit]);

  const handleRefresh = () => {
    if (source === 'discover') void loadDiscover();
    else if (source === 'hn') void loadHn();
    else if (source === 'devto') void loadDevto(devtoTag);
    else void loadReddit(sub, sort);
  };

  const handleCustomSub = (e: FormEvent) => {
    e.preventDefault();
    const clean = customSub.trim().replace(/^r\//i, '');
    if (!clean) return;
    setSub(clean);
    setCustomSub('');
  };

  const handleSaveRedditAsQuestion = (post: RedditPost) => {
    onSavePostAsQuestion({
      title: post.title,
      cat: mapSubToQuestionCategory(post.subreddit),
      diff: 'Medium',
      answer: post.selftext
        ? `${post.selftext}\n\nSource: ${post.permalink}`
        : `Discussion from r/${post.subreddit}.\n\nSource: ${post.permalink}`,
      code: '',
      tip: 'Summarize the key takeaway in 2 clear sentences aloud.',
    });
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono-label text-[var(--muted)]">// Zero-Key + Reddit Live Feed</p>
            <h2 className="text-base font-semibold mt-0.5">Developer &amp; Interview Updates</h2>
          </div>
          <button type="button" className="btn-secondary text-xs" onClick={handleRefresh} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Source Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'discover', label: 'Daily Briefing' },
            { id: 'hn', label: 'Hacker News' },
            { id: 'devto', label: 'Dev.to' },
            { id: 'reddit', label: 'Reddit' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className="chip"
              aria-pressed={source === item.id}
              onClick={() => setSource(item.id as FeedSource)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Contextual Filters */}
        {source === 'devto' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {DEVTO_TAGS.map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={devtoTag === t} onClick={() => setDevtoTag(t)}>
                #{t}
              </button>
            ))}
          </div>
        )}

        {source === 'reddit' && (
          <div className="space-y-2">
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
              <div className="flex items-center gap-1.5">
                {(['hot', 'new', 'top'] as const).map((s) => (
                  <button key={s} type="button" className="chip capitalize" aria-pressed={sort === s} onClick={() => setSort(s)}>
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
        )}
      </div>

      {/* Daily Briefing: LeetCode POTD + Top Dev.to */}
      {source === 'discover' && (
        <div className="space-y-4">
          {daily && (
            <div className="surface-card p-5 space-y-3 border-[var(--primary)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                  <span className="font-mono-label text-[var(--primary)] font-semibold">
                    LeetCode Daily // {daily.date}
                  </span>
                </div>
                <span className={`badge ${daily.difficulty === 'Hard' ? 'badge-error' : daily.difficulty === 'Medium' ? 'badge-warning' : 'badge-success'}`}>
                  {daily.difficulty}
                </span>
              </div>
              <h3 className="font-dot text-2xl font-bold tracking-wide">{daily.title}</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="badge badge-neutral tabular">AC {daily.acRate}%</span>
                {daily.tags.slice(0, 4).map((t) => (
                  <span key={t} className="badge badge-primary">{t}</span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <a href={daily.url} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs">
                  Solve on LeetCode <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={() => onAddPostToTask(`LeetCode Daily: ${daily.title} (${daily.difficulty})`, 'DSA', daily.url)}
                >
                  <Plus className="w-3.5 h-3.5" /> Add to Today
                </button>
              </div>
            </div>
          )}

          {!daily && dailyError && (
            <p className="text-xs text-[var(--muted)]">{dailyError}</p>
          )}

          <div className="space-y-2.5">
            <p className="font-mono-label text-[var(--muted)] px-1">// Fresh Interview Reads (Dev.to)</p>
            {devtoPosts.map((a) => (
              <article key={a.id} className="surface-card p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="badge badge-primary">Dev.to</span>
                  {a.tags.slice(0, 3).map((t) => (
                    <span key={t} className="badge badge-neutral">#{t}</span>
                  ))}
                  <span className="text-xs text-[var(--muted)] inline-flex items-center gap-1 ml-auto tabular">
                    <Clock className="w-3 h-3" aria-hidden="true" /> {a.readingTime}m
                  </span>
                </div>
                <h3 className="text-sm font-semibold leading-snug">
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {a.title}
                  </a>
                </h3>
                {a.description && <p className="text-xs text-[var(--muted)]">{a.description}</p>}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)] text-xs text-[var(--muted)]">
                  <span>{a.author} · {a.reactions} likes</span>
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={() => onAddPostToTask(`Read: ${a.title.slice(0, 80)}`, 'General', a.url)}
                  >
                    <Plus className="w-3.5 h-3.5" /> Task
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Hacker News */}
      {source === 'hn' && (
        <div className="space-y-2.5">
          {loading && <div className="surface-card p-6 text-center text-xs text-[var(--muted)]">Loading Hacker News top stories...</div>}
          {!loading && error && <p role="alert" className="text-xs text-[var(--error)]">{error}</p>}
          {!loading &&
            hnPosts.map((p) => (
              <article key={p.id} className="surface-card p-4 space-y-2">
                <h3 className="text-sm font-semibold leading-snug">
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {p.title}
                  </a>
                </h3>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)] text-xs text-[var(--muted)] tabular">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1"><ArrowUp className="w-3.5 h-3.5" /> {p.score}</span>
                    <span className="inline-flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> {p.numComments}</span>
                    <span>u/{p.author} · {relativeTime(p.createdUtc)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="btn-ghost text-xs"
                      onClick={() => onAddPostToTask(`Read HN: ${p.title.slice(0, 80)}`, 'General', p.url)}
                    >
                      <Plus className="w-3.5 h-3.5" /> Task
                    </button>
                    <a href={p.discussionUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost text-xs">
                      Thread <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
        </div>
      )}

      {/* Dev.to */}
      {source === 'devto' && (
        <div className="space-y-2.5">
          {loading && <div className="surface-card p-6 text-center text-xs text-[var(--muted)]">Loading Dev.to #{devtoTag}...</div>}
          {!loading && error && <p role="alert" className="text-xs text-[var(--error)]">{error}</p>}
          {!loading &&
            devtoPosts.map((a) => (
              <article key={a.id} className="surface-card p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {a.tags.map((t) => <span key={t} className="badge badge-neutral">#{t}</span>)}
                  <span className="text-xs text-[var(--muted)] ml-auto tabular">{a.readingTime} min read</span>
                </div>
                <h3 className="text-sm font-semibold leading-snug">
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    {a.title}
                  </a>
                </h3>
                {a.description && <p className="text-xs text-[var(--muted)]">{a.description}</p>}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)] text-xs text-[var(--muted)]">
                  <span>{a.author} · {a.reactions} reactions · {a.comments} comments</span>
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={() => onAddPostToTask(`Read: ${a.title.slice(0, 80)}`, 'General', a.url)}
                  >
                    <Plus className="w-3.5 h-3.5" /> Task
                  </button>
                </div>
              </article>
            ))}
        </div>
      )}

      {/* Reddit */}
      {source === 'reddit' && (
        <>
          {loading && <div className="surface-card p-8 text-center text-sm text-[var(--muted)]">Fetching r/{sub}...</div>}
          {!loading && redditError && (
            <div role="alert" className="surface-card p-5 space-y-3 border-[var(--warning)]">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 text-[var(--warning)] mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-sm font-semibold">Reddit feed requires OAuth on server IPs</h3>
                  <p className="text-xs text-[var(--muted)] leading-relaxed">{redditError.message}</p>
                  <div className="pt-1 flex flex-wrap gap-2">
                    <a href={redditError.redditUrl} target="_blank" rel="noopener noreferrer" className="btn-primary text-xs">
                      Open r/{sub} on Reddit <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button type="button" className="btn-secondary text-xs" onClick={() => setSource('discover')}>
                      Use Zero-Key Daily Feed
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          {!loading && !redditError && redditFeed && (
            <div className="space-y-2.5">
              {redditFeed.posts.map((post) => (
                <article key={post.id} className="surface-card p-4 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge badge-primary">r/{post.subreddit}</span>
                    {post.flair && <span className="badge badge-neutral">{post.flair}</span>}
                    <span className="text-xs text-[var(--muted)]">u/{post.author} · {relativeTime(post.createdUtc)}</span>
                  </div>
                  <h3 className="text-sm font-semibold leading-snug">
                    <a href={post.permalink} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {post.title}
                    </a>
                  </h3>
                  {post.selftext && <p className="text-xs text-[var(--muted)] line-clamp-3">{post.selftext}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center gap-3 text-xs text-[var(--muted)] tabular">
                      <span className="inline-flex items-center gap-1"><ArrowUp className="w-3.5 h-3.5" /> {post.score}</span>
                      <span className="inline-flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> {post.numComments}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        className="btn-ghost text-xs"
                        onClick={() => onAddPostToTask(`Read: ${post.title.slice(0, 90)}`, mapSubToTaskCategory(post.subreddit), post.permalink)}
                      >
                        <Plus className="w-3.5 h-3.5" /> Task
                      </button>
                      <button type="button" className="btn-ghost text-xs" onClick={() => handleSaveRedditAsQuestion(post)}>
                        <BookmarkPlus className="w-3.5 h-3.5" /> Study Bank
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
