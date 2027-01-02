import type { AppState } from '../types';
import { getLocalDateKey, uid } from '../utils/dates';
import { DEFAULT_VOCAB } from './vocab';
import { DEFAULT_QUESTIONS } from './questions';
import { DEFAULT_ROADMAP } from './roadmap';

export function createDefaultState(): AppState {
  const today = getLocalDateKey();
  return {
    version: 1,
    tasks: [
      { id: uid('t'), title: 'Solve 2 Sliding Window problems on LeetCode', category: 'DSA', priority: 'High', mins: 45, done: false, notes: 'Focus on explaining O(n) complexity aloud.', date: today, completedAt: null },
      { id: uid('t'), title: 'Practice "Tell me about yourself" out loud (90s)', category: 'English', priority: 'High', mins: 10, done: false, notes: 'Use Present → Past metric → Why this role.', date: today, completedAt: null },
      { id: uid('t'), title: 'Review DB Indexing (B-Tree vs LSM-Tree) & EXPLAIN', category: 'Core CS', priority: 'Medium', mins: 25, done: false, notes: '', date: today, completedAt: null },
      { id: uid('t'), title: 'Learn 3 vocabulary words & write 1 sentence each', category: 'English', priority: 'Medium', mins: 15, done: false, notes: '', date: today, completedAt: null },
      { id: uid('t'), title: 'Read URL Shortener & Rate Limiter notes', category: 'System Design', priority: 'Low', mins: 25, done: false, notes: '', date: today, completedAt: null },
    ],
    vocab: DEFAULT_VOCAB.map((v) => ({ ...v })),
    questions: DEFAULT_QUESTIONS.map((q) => ({ ...q })),
    dsaProblems: [
      {
        id: 'dsa1',
        title: 'Longest Substring Without Repeating Characters',
        platform: 'LeetCode',
        pattern: 'Sliding Window',
        difficulty: 'Medium',
        status: 'Hint Needed',
        timeMins: 32,
        url: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
        notes: 'Use a Map storing last seen index to jump left pointer in O(1).',
        solvedAt: today,
        revisitDate: today,
      },
      {
        id: 'dsa2',
        title: 'Two Sum',
        platform: 'LeetCode',
        pattern: 'Hash Map',
        difficulty: 'Easy',
        status: 'Solved',
        timeMins: 10,
        url: 'https://leetcode.com/problems/two-sum/',
        notes: 'Single-pass complement lookup.',
        solvedAt: today,
        revisitDate: null,
      },
    ],
    roadmap: DEFAULT_ROADMAP.map((r) => ({ ...r })),
    habits: [
      { id: 'h1', title: 'Solve 1 DSA problem (explain complexity aloud)', category: 'DSA', completedDates: [] },
      { id: 'h2', title: 'Practice 10 min English speaking / pronunciation', category: 'English', completedDates: [] },
      { id: 'h3', title: 'Read 1 System Design or Core CS concept', category: 'System Design', completedDates: [] },
    ],
    mistakes: [],
    dismissedRolloverDate: null,
    journal: [],
    dailyStats: {
      [today]: { focusMins: 0, englishDrills: 0, interviewReviews: 0, tasksCompleted: 0 },
    },
    grammarScore: { correct: 0, total: 0 },
    ui: {
      activeTab: 'today',
      vocabFilter: 'all',
      vocabIndex: 0,
      promptIndex: 0,
      grammarIndex: 0,
      theme: 'system',
    },
  };
}
