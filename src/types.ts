export type TaskCategory =
  | 'DSA'
  | 'System Design'
  | 'Core CS'
  | 'English'
  | 'Project'
  | 'General';

export type Priority = 'High' | 'Medium' | 'Low';

export interface TaskItem {
  id: string;
  title: string;
  category: TaskCategory;
  priority: Priority;
  mins: number;
  done: boolean;
  notes: string;
  date: string;
  completedAt: string | null;
  focusMins?: number;
}

export interface HabitItem {
  id: string;
  title: string;
  category: TaskCategory;
  completedDates: string[];
}

export interface SrsMeta {
  ease: number;
  intervalDays: number;
  reps: number;
  nextReviewDate: string;
}

export interface VocabCard {
  id: string;
  word: string;
  pos: string;
  ipa: string;
  meaning: string;
  example: string;
  upgrade: string;
  audioUrl?: string;
  synonyms?: string[];
  mastered: boolean;
  srs?: SrsMeta;
}

export interface DictionaryDefinition {
  definition: string;
  example: string;
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: DictionaryDefinition[];
  synonyms: string[];
}

export interface DictionaryLookupResult {
  word: string;
  phonetic: string;
  audioUrl: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  synonyms: string[];
  meanings: DictionaryMeaning[];
  sourceUrl?: string;
  cached?: boolean;
}

export interface RedditPost {
  id: string;
  title: string;
  author: string;
  subreddit: string;
  score: number;
  numComments: number;
  createdUtc: number;
  permalink: string;
  externalUrl: string;
  flair: string;
  selftext: string;
}

export interface RedditFeedResponse {
  subreddit: string;
  sort: 'hot' | 'new' | 'top';
  source: 'oauth' | 'public-json';
  fetchedAt: string;
  posts: RedditPost[];
  cached?: boolean;
}

export interface LeetCodeDailyChallenge {
  date: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  acRate: number;
  url: string;
  tags: string[];
  fetchedAt: string;
  cached?: boolean;
}

export interface HnPost {
  id: string;
  title: string;
  author: string;
  score: number;
  numComments: number;
  createdUtc: number;
  url: string;
  discussionUrl: string;
}

export interface DevtoPost {
  id: string;
  title: string;
  author: string;
  description: string;
  url: string;
  readingTime: number;
  reactions: number;
  comments: number;
  publishedAt: string;
  tags: string[];
}

export type QuestionCategory =
  | 'DSA'
  | 'System Design'
  | 'Core CS'
  | 'OOP & Web'
  | 'Behavioral';

export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type MasteryStatus = 'new' | 'reviewing' | 'confident';

export interface InterviewQuestion {
  id: string;
  cat: QuestionCategory;
  diff: Difficulty;
  title: string;
  status: MasteryStatus;
  answer: string;
  code: string;
  tip: string;
  notes: string;
  srs?: SrsMeta;
}

export interface RoadmapItem {
  id: string;
  week: string;
  title: string;
  done: boolean;
}

export interface JournalEntry {
  id: string;
  date: string;
  win: string;
  learned: string;
  improve: string;
  tomorrow: string;
}

export interface DailyStat {
  focusMins: number;
  englishDrills: number;
  interviewReviews: number;
  tasksCompleted: number;
}

export interface GrammarDrill {
  q: string;
  options: string[];
  ans: number;
  explain: string;
}

export interface SpeakingPrompt {
  cat: string;
  prompt: string;
  tip: string;
}

export type TabId = 'today' | 'english' | 'interview' | 'feed' | 'journal' | 'progress';

export interface MistakeItem {
  id: string;
  term: string;
  kind: 'pronunciation' | 'phrasing';
  tip: string;
  hits: number;
  clearStreak: number;
  lastSeen: string;
  cleared: boolean;
}

export interface DsaProblem {
  id: string;
  title: string;
  platform: 'LeetCode' | 'GFG' | 'Codeforces' | 'Other';
  pattern: string;
  difficulty: Difficulty;
  status: 'Solved' | 'Hint Needed' | 'Revisit';
  timeMins: number;
  url: string;
  notes: string;
  solvedAt: string;
  revisitDate: string | null;
}

export interface AppState {
  version: number;
  tasks: TaskItem[];
  vocab: VocabCard[];
  questions: InterviewQuestion[];
  dsaProblems: DsaProblem[];
  roadmap: RoadmapItem[];
  habits: HabitItem[];
  mistakes: MistakeItem[];
  dismissedRolloverDate: string | null;
  journal: JournalEntry[];
  dailyStats: Record<string, DailyStat>;
  grammarScore: { correct: number; total: number };
  ui: {
    activeTab: TabId;
    vocabFilter: 'all' | 'learning' | 'mastered';
    vocabIndex: number;
    promptIndex: number;
    grammarIndex: number;
    theme: 'light' | 'dark' | 'system';
  };
}

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'info' | 'success' | 'warning' | 'error';
}
