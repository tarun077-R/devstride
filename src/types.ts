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
}

export interface VocabCard {
  id: string;
  word: string;
  pos: string;
  ipa: string;
  meaning: string;
  example: string;
  upgrade: string;
  mastered: boolean;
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

export type TabId = 'today' | 'english' | 'interview' | 'journal' | 'progress';

export interface AppState {
  version: number;
  tasks: TaskItem[];
  vocab: VocabCard[];
  questions: InterviewQuestion[];
  roadmap: RoadmapItem[];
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
