export interface AnalysisFinding {
  match: string;
  count: number;
  fix: string;
}

export interface TextSegment {
  text: string;
  flagged: boolean;
}

export interface AnalysisResult {
  words: number;
  sentences: number;
  avgWords: number;
  findings: AnalysisFinding[];
  segments: TextSegment[];
}

interface Rule {
  pattern: RegExp;
  fix: string;
}

const ENGLISH_RULES: Rule[] = [
  { pattern: /\bdiscuss\s+about\b/gi, fix: 'Use "discuss" without "about".' },
  { pattern: /\brevert\s+back\b/gi, fix: 'Use "get back to you" or "reply" instead of "revert back".' },
  { pattern: /\breturn\s+back\b/gi, fix: 'Just use "return".' },
  { pattern: /\bcope\s+up\s+with\b/gi, fix: 'Use "keep up with" or "cope with".' },
  { pattern: /\bprepone(d)?\b/gi, fix: 'Use "move up" or "bring forward" instead of "prepone".' },
  { pattern: /\bmore\s+better\b/gi, fix: 'Replace "more better" with "much better" or "far more effective".' },
  { pattern: /\bi\s+am\s+having\b/gi, fix: 'For skills or experience, use "I have" instead of "I am having".' },
  { pattern: /\bworking\s+since\s+\d+/gi, fix: 'Use "for" with durations (e.g., "have been working for 2 years").' },
  { pattern: /\bdidn['’]?t\s+(went|worked|knew|saw|had)\b/gi, fix: 'After "didn’t", use the base verb (go, work, know, see, have).' },
  { pattern: /\bdo\s+the\s+needful\b/gi, fix: 'Be specific: "Please review and merge" or "Please handle this."' },
  { pattern: /\bbasically\b/gi, fix: 'Filler word — try cutting "basically" to sound sharper.' },
  { pattern: /\bactually\b/gi, fix: 'Filler word — often removable without losing meaning.' },
  { pattern: /\bkind\s+of\b|\bsort\s+of\b/gi, fix: 'Soft hedging — replace with a direct, precise statement.' },
  { pattern: /\bliterally\b/gi, fix: 'Overused filler — omit unless strictly factual.' },
  { pattern: /\bvery\s+(good|bad|big|small|fast|slow|hard)\b/gi, fix: 'Use stronger words (e.g., "effective", "bottleneck", "scalable", "concise").' },
  { pattern: /\b(um|uh|umm|uhh)\b/gi, fix: 'Pause silently for 1 second instead of using filler sounds.' },
  { pattern: /\bthings\b|\bstuff\b/gi, fix: 'Replace vague nouns with exact technical terms (e.g., "edge cases", "requests").' },
];

export function analyzeEnglishText(input: string): AnalysisResult {
  const clean = input.trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  const sentences = clean
    ? clean.split(/[.!?]+/).filter((s) => s.trim().length > 0).length
    : 0;
  const avgWords = sentences ? Math.round(words / sentences) : words;

  const findings: AnalysisFinding[] = [];
  const ranges: Array<{ start: number; end: number }> = [];

  for (const rule of ENGLISH_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let count = 0;
    let firstMatch = '';
    let match: RegExpExecArray | null;
    while ((match = regex.exec(clean)) !== null) {
      if (!firstMatch) firstMatch = match[0];
      count++;
      ranges.push({ start: match.index, end: match.index + match[0].length });
    }
    if (count > 0) {
      findings.push({ match: firstMatch, count, fix: rule.fix });
    }
  }

  // Merge overlapping match ranges cleanly for safe React rendering (no dangerouslySetInnerHTML)
  ranges.sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const r of merged) {
    if (r.start > cursor) {
      segments.push({ text: clean.slice(cursor, r.start), flagged: false });
    }
    segments.push({ text: clean.slice(r.start, r.end), flagged: true });
    cursor = r.end;
  }
  if (cursor < clean.length) {
    segments.push({ text: clean.slice(cursor), flagged: false });
  }

  return { words, sentences, avgWords, findings, segments };
}
