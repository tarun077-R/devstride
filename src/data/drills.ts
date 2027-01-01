import type { GrammarDrill, SpeakingPrompt } from '../types';

export const SPEAKING_PROMPTS: SpeakingPrompt[] = [
  { cat: 'Behavioral', prompt: 'Tell me about yourself in 90 seconds (Past → Present → Why this role).', tip: 'Highlight 1 impactful project with a number/metric, not just a list of languages.' },
  { cat: 'Technical Storytelling', prompt: 'Describe the hardest bug you ever solved. What made it tricky?', tip: 'Use: Symptom → Hypothesis → Investigation → Root Cause → Prevention.' },
  { cat: 'System Design English', prompt: 'Explain the difference between SQL and NoSQL to a non-technical product manager.', tip: 'Avoid heavy jargon. Use an analogy like structured spreadsheets vs flexible folders.' },
  { cat: 'DSA Thinking Aloud', prompt: 'Walk through how you would find the first non-repeating character in a string.', tip: 'State brute force in 10 seconds, then explain the O(n) hash-map optimization.' },
  { cat: 'Collaboration', prompt: 'Tell me about a time you disagreed with a teammate’s technical approach.', tip: 'Focus on data, shared goals, and empathy — never blame the other person.' },
  { cat: 'Self-Awareness', prompt: 'What is one technical weakness you are actively improving right now?', tip: 'Pick a real skill gap and describe the concrete weekly habit fixing it.' },
  { cat: 'Architecture', prompt: 'When would you add caching to a backend API, and what can go wrong?', tip: 'Mention latency gains AND cache invalidation, stale reads, and thundering herd.' },
  { cat: 'Ownership', prompt: 'Tell me about a mistake or missed deadline and what you changed afterward.', tip: 'Own it directly with "I", explain the fix, and share the safeguard you added.' },
];

export const GRAMMAR_DRILLS: GrammarDrill[] = [
  {
    q: 'Talking about your work duration in an interview:',
    options: [
      'I am working as a backend developer since two years.',
      'I have been working as a backend developer for two years.',
      'I worked as a backend developer since two years.',
    ],
    ans: 1,
    explain: 'Use Present Perfect Continuous ("have been working") + "for" for durations like "two years" ("since" is for a specific starting point like "2025").',
  },
  {
    q: 'Starting a design discussion with your interviewer:',
    options: [
      'Let us discuss about the database schema first.',
      'Let us discuss regarding the database schema first.',
      'Let us discuss the database schema first.',
    ],
    ans: 2,
    explain: '"Discuss" already means "talk about" — never follow it with "about" or "regarding".',
  },
  {
    q: 'Promising a follow-up after an interview:',
    options: [
      'I will revert back to you with the test results by tomorrow.',
      'I will get back to you with the test results by tomorrow.',
      'I will return back the results tomorrow.',
    ],
    ans: 1,
    explain: '"Revert back" is redundant in international English. Use "get back to you", "reply", or "follow up".',
  },
  {
    q: 'Handling a feature deadline shift politely:',
    options: [
      'We preponed the deployment to Friday morning.',
      'We moved the deployment up to Friday morning.',
      'We made the deployment more earlier to Friday.',
    ],
    ans: 1,
    explain: 'Use "moved up" or "brought forward" instead of "preponed", and avoid double comparatives like "more earlier".',
  },
  {
    q: 'Describing a bug you introduced:',
    options: [
      'Yesterday the login flow didn’t worked because of a null pointer.',
      'Yesterday the login flow didn’t work because of a null pointer.',
      'Yesterday the login flow wasn’t working due to the reason of null.',
    ],
    ans: 1,
    explain: 'After "didn’t", always use the base verb ("work", not "worked"). Keep the cause concise.',
  },
  {
    q: 'Explaining why you picked one database over another:',
    options: [
      'One of the main reason we chose Postgres is ACID compliance.',
      'One of the main reasons we chose Postgres is ACID compliance.',
      'One of main reason we choose Postgres is ACID compliance.',
    ],
    ans: 1,
    explain: 'After "one of the", always use a plural noun ("reasons").',
  },
  {
    q: 'Referring to your years of experience:',
    options: [
      'I am having three years of experience in React and Node.js.',
      'I have three years of experience in React and Node.js.',
      'I have three years experiences with React and Node.js.',
    ],
    ans: 1,
    explain: '"Have" (possession) is a stative verb — avoid "am having". "Experience" (work history) is uncountable.',
  },
  {
    q: 'Offering constructive disagreement in a code review:',
    options: [
      'Your approach is wrong because it is slow.',
      'I think maybe it might possibly be a bit slow, sorry.',
      'One concern with this approach is its O(n²) lookup — could we use a Set here?',
    ],
    ans: 2,
    explain: 'Be respectful, direct, and data-driven. Name the concrete trade-off and suggest an alternative.',
  },
  {
    q: 'Comparing two algorithms cleanly:',
    options: [
      'Merge sort is more better than bubble sort for large inputs.',
      'Merge sort is far more efficient than bubble sort for large inputs.',
      'Merge sort is best than bubble sort for large inputs.',
    ],
    ans: 1,
    explain: 'Never say "more better". Use "far better" or "far more efficient" with specific reasoning.',
  },
  {
    q: 'Asking about an ambiguous edge case:',
    options: [
      'How should the function behave if the input list is empty?',
      'Tell me what to do when list empty.',
      'Is empty list coming or not?',
    ],
    ans: 0,
    explain: 'Clear, polite, and precise phrasing signals strong engineering communication.',
  },
];

export const DSA_PATTERNS = [
  { clue: 'Sorted array, pairs / triplets summing to target', pattern: 'Two Pointers', complexity: 'O(n) time, O(1) space' },
  { clue: 'Contiguous subarray / substring with constraint', pattern: 'Sliding Window', complexity: 'O(n) time, O(k) space' },
  { clue: '"Minimize the maximum" / monotonic condition', pattern: 'Binary Search on Answer', complexity: 'O(n log R) time' },
  { clue: 'Top K largest/smallest, K-way merge, median', pattern: 'Heap / Priority Queue', complexity: 'O(n log k) time' },
  { clue: 'Next greater/smaller element, histogram area', pattern: 'Monotonic Stack', complexity: 'O(n) time, O(n) space' },
  { clue: 'Shortest path in unweighted graph / level-order', pattern: 'BFS (Queue)', complexity: 'O(V + E) time' },
  { clue: 'Dependency order, course schedule', pattern: "Topological Sort (Kahn's)", complexity: 'O(V + E) time' },
  { clue: 'Connected components, cycle in undirected graph', pattern: 'Union-Find (DSU)', complexity: 'O(α(n)) amortized' },
  { clue: 'Overlapping subproblems, count ways, min/max cost', pattern: 'Dynamic Programming', complexity: 'States × Transitions' },
];
