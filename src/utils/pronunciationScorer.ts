export type WordMatchStatus = 'correct' | 'close' | 'missed';

export interface WordComparison {
  target: string;
  heard?: string;
  status: WordMatchStatus;
  similarity: number;
}

export interface PronunciationEvaluation {
  score: number;
  verdict: 'clear' | 'close' | 'retry';
  label: string;
  heard: string;
  confidence: number | null;
  wordResults: WordComparison[];
  extraWords: string[];
  tips: string[];
}

const CONTRACTIONS: Record<string, string> = {
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "can't": 'cannot',
  "won't": 'will not',
  "isn't": 'is not',
  "aren't": 'are not',
  "wasn't": 'was not',
  "weren't": 'were not',
  "haven't": 'have not',
  "hasn't": 'has not',
  "hadn't": 'had not',
  "couldn't": 'could not',
  "wouldn't": 'would not',
  "shouldn't": 'should not',
  "it's": 'it is',
  "that's": 'that is',
  "there's": 'there is',
  "i'm": 'i am',
  "we're": 'we are',
  "they're": 'they are',
  "you're": 'you are',
  "i've": 'i have',
  "we've": 'we have',
  "let's": 'let us',
  "i'll": 'i will',
  "we'll": 'we will',
};

// Equivalent spoken forms common in developer English
const ALIASES: Record<string, string> = {
  sql: 'sequel',
  api: 'a p i',
  'o(n)': 'o of n',
  'o(1)': 'o of one',
  'o(log': 'o of log',
  json: 'jason',
  cache: 'cash',
  regex: 'redge ex',
  cli: 'c l i',
};

export function normalizeForSpeech(text: string): string[] {
  const lower = text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[-–—/]/g, ' ')
    .replace(/["“”(),.!?;:[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!lower) return [];

  const tokens: string[] = [];
  for (const raw of lower.split(' ')) {
    const clean = raw.replace(/^'+|'+$/g, '');
    if (!clean) continue;
    const expanded = CONTRACTIONS[clean];
    if (expanded) {
      tokens.push(...expanded.split(' '));
    } else {
      tokens.push(clean);
    }
  }
  return tokens;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = Array.from({ length: n + 1 }, (_, i) => i);
  const curr = new Array<number>(n + 1);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function wordSimilarity(target: string, heard: string): number {
  if (target === heard) return 1;
  if (ALIASES[target] === heard || ALIASES[heard] === target) return 1;

  // Treat phonetic homophones commonly returned by SpeechRecognition
  const homophones: Array<[string, string]> = [
    ['cache', 'cash'],
    ['queue', 'cue'],
    ['queue', 'q'],
    ['suite', 'sweet'],
    ['byte', 'bite'],
    ['tier', 'tear'],
    ['route', 'root'],
    ['their', 'there'],
    ['two', 'to'],
    ['too', 'to'],
    ['one', '1'],
    ['two', '2'],
    ['three', '3'],
    ['four', '4'],
    ['five', '5'],
  ];
  for (const [x, y] of homophones) {
    if ((target === x && heard === y) || (target === y && heard === x)) return 0.96;
  }

  const maxLen = Math.max(target.length, heard.length);
  if (maxLen === 0) return 1;
  return Math.max(0, 1 - levenshtein(target, heard) / maxLen);
}

/**
 * Evaluate spoken transcript intelligibility against target word or sentence
 * using DP word alignment and character-level Levenshtein similarity.
 */
export function evaluatePronunciation(
  targetText: string,
  spokenText: string,
  confidence?: number | null
): PronunciationEvaluation {
  const displayTargets = targetText
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const targetTokens = normalizeForSpeech(targetText);
  const heardTokens = normalizeForSpeech(spokenText);

  if (targetTokens.length === 0) {
    return {
      score: 0,
      verdict: 'retry',
      label: 'NO TARGET',
      heard: spokenText.trim(),
      confidence: null,
      wordResults: [],
      extraWords: [],
      tips: ['Select or enter a target word or sentence first.'],
    };
  }

  if (heardTokens.length === 0) {
    return {
      score: 0,
      verdict: 'retry',
      label: 'NO SPEECH',
      heard: '',
      confidence: null,
      wordResults: targetTokens.map((t) => ({ target: t, status: 'missed', similarity: 0 })),
      extraWords: [],
      tips: ['No speech detected. Check your microphone permission and speak clearly closer to the mic.'],
    };
  }

  // Optimal global sequence alignment (Needleman-Wunsch style)
  const m = targetTokens.length;
  const n = heardTokens.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  const move: string[][] = Array.from({ length: m + 1 }, () => new Array<string>(n + 1).fill(''));

  const GAP = -0.35;
  for (let i = 1; i <= m; i++) {
    dp[i][0] = i * GAP;
    move[i][0] = 'up';
  }
  for (let j = 1; j <= n; j++) {
    dp[0][j] = j * GAP;
    move[0][j] = 'left';
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const sim = wordSimilarity(targetTokens[i - 1], heardTokens[j - 1]);
      const matchScore = sim >= 0.85 ? 1.0 : sim >= 0.55 ? sim * 0.8 : -0.45;
      const diag = dp[i - 1][j - 1] + matchScore;
      const up = dp[i - 1][j] + GAP;
      const left = dp[i][j - 1] + GAP;

      if (diag >= up && diag >= left) {
        dp[i][j] = diag;
        move[i][j] = 'diag';
      } else if (up >= left) {
        dp[i][j] = up;
        move[i][j] = 'up';
      } else {
        dp[i][j] = left;
        move[i][j] = 'left';
      }
    }
  }

  const aligned: WordComparison[] = [];
  const extraWords: string[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    const dir = move[i][j];
    if (i > 0 && j > 0 && dir === 'diag') {
      const t = targetTokens[i - 1];
      const h = heardTokens[j - 1];
      const sim = wordSimilarity(t, h);
      const status: WordMatchStatus = sim >= 0.82 ? 'correct' : sim >= 0.5 ? 'close' : 'missed';
      aligned.unshift({ target: t, heard: h, status, similarity: sim });
      i--;
      j--;
    } else if (i > 0 && (j === 0 || dir === 'up')) {
      aligned.unshift({ target: targetTokens[i - 1], status: 'missed', similarity: 0 });
      i--;
    } else {
      extraWords.unshift(heardTokens[j - 1]);
      j--;
    }
  }

  // If display tokens match normalized count, keep original capitalization for readability
  if (displayTargets.length === aligned.length) {
    for (let k = 0; k < aligned.length; k++) {
      aligned[k].target = displayTargets[k].replace(/^["“”]+|["“”.,!?;:]+$/g, '') || aligned[k].target;
    }
  }

  // Compute weighted accuracy score (penalize slightly for many extra filler words)
  const totalSim = aligned.reduce((acc, w) => acc + (w.status === 'correct' ? 1 : w.status === 'close' ? w.similarity * 0.8 : 0), 0);
  const rawPct = (totalSim / aligned.length) * 100;
  const extraPenalty = Math.min(15, extraWords.length * 4);
  const score = Math.max(0, Math.min(100, Math.round(rawPct - extraPenalty)));

  const verdict: PronunciationEvaluation['verdict'] =
    score >= 85 ? 'clear' : score >= 60 ? 'close' : 'retry';
  const label =
    verdict === 'clear' ? 'CLEAR' : verdict === 'close' ? 'CLOSE' : 'TRY AGAIN';

  const tips: string[] = [];
  const missed = aligned.filter((w) => w.status === 'missed').map((w) => w.target);
  const close = aligned.filter((w) => w.status === 'close');

  if (missed.length > 0) {
    tips.push(`Focus on clearly pronouncing: ${missed.slice(0, 4).join(', ')}.`);
  }
  if (close.length > 0) {
    tips.push(
      `Almost there on: ${close
        .slice(0, 3)
        .map((c) => `"${c.target}" (heard "${c.heard}")`)
        .join(', ')}.`
    );
  }
  if (extraWords.length > 0) {
    tips.push(`Avoid extra words/fillers (${extraWords.slice(0, 3).join(', ')}) — pause briefly before speaking.`);
  }
  if (verdict === 'clear' && tips.length === 0) {
    tips.push('Crisp, intelligible delivery! Try saying it again at natural interview pace.');
  } else if (verdict !== 'clear') {
    tips.push('Tap Listen (0.75× slow) once, then mirror the stress and rhythm.');
  }

  const confPct =
    typeof confidence === 'number' && Number.isFinite(confidence) && confidence > 0
      ? Math.round(confidence * 100)
      : null;

  return {
    score,
    verdict,
    label,
    heard: spokenText.trim(),
    confidence: confPct,
    wordResults: aligned,
    extraWords,
    tips,
  };
}
