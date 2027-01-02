import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Volume2,
  RotateCcw,
  Shuffle,
  Check,
  AlertTriangle,
  X,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { VocabCard } from '../types';
import { lookupDictionaryWord } from '../api';
import {
  PRONUNCIATION_ITEMS,
  type PronunciationCategory,
  type PronunciationItem,
} from '../data/pronunciation';
import {
  evaluatePronunciation,
  type PronunciationEvaluation,
} from '../utils/pronunciationScorer';
import { MicVisualizer } from './MicVisualizer';

interface PronunciationPracticeProps {
  vocab: VocabCard[];
  onLogSuccess: (wordOrLabel: string, score: number) => void;
  onRecordMistake?: (term: string, kind: 'pronunciation' | 'phrasing', tip: string) => void;
  onClearProgress?: (terms: string[]) => void;
}

type FilterMode = 'All' | PronunciationCategory | 'My Vocab Deck' | 'Custom';

interface AttemptRecord {
  id: string;
  target: string;
  heard: string;
  score: number;
  verdict: PronunciationEvaluation['verdict'];
  at: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const FILTER_OPTIONS: FilterMode[] = [
  'All',
  'Tricky Dev Words',
  'Interview Sentences',
  'Common Confusions',
  'My Vocab Deck',
  'Custom',
];

const ACCENT_OPTIONS = [
  { code: 'en-US', label: 'EN-US' },
  { code: 'en-IN', label: 'EN-IN' },
  { code: 'en-GB', label: 'EN-GB' },
];

export function PronunciationPractice({
  vocab,
  onLogSuccess,
  onRecordMistake,
  onClearProgress,
}: PronunciationPracticeProps) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finalTranscriptRef = useRef('');
  const interimTranscriptRef = useRef('');
  const bestConfidenceRef = useRef<number | null>(null);

  const [filter, setFilter] = useState<FilterMode>('All');
  const [index, setIndex] = useState(0);
  const [accent, setAccent] = useState('en-US');

  const [customText, setCustomText] = useState(
    'We optimized the database query and reduced API latency by forty percent.'
  );

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [micError, setMicError] = useState('');
  const [manualHeard, setManualHeard] = useState('');
  const [result, setResult] = useState<PronunciationEvaluation | null>(null);
  const [history, setHistory] = useState<AttemptRecord[]>([]);
  const [dictAudioCache, setDictAudioCache] = useState<Record<string, string>>({});

  const speechSupported = useMemo(() => getSpeechRecognitionCtor() !== null, []);

  // Build active deck based on selected mode
  const deck = useMemo<PronunciationItem[]>(() => {
    if (filter === 'Custom') {
      return [
        {
          id: 'custom',
          cat: 'Interview Sentences',
          target: customText.trim() || 'Hello world',
          displayLabel: 'Custom Practice',
          context: 'Your own word or interview answer',
          tip: 'Read slowly with crisp consonants and clear word endings.',
          isWord: customText.trim().split(/\s+/).length === 1,
        },
      ];
    }
    if (filter === 'My Vocab Deck') {
      return vocab.map((v) => ({
        id: `vocab_${v.id}`,
        cat: 'Tricky Dev Words',
        target: v.word,
        displayLabel: v.word,
        stress: v.pos,
        ipa: v.ipa,
        context: v.meaning,
        tip: v.example ? `Use in context: "${v.example}"` : 'Listen once, then repeat clearly.',
        isWord: v.word.trim().split(/\s+/).length === 1,
      }));
    }
    if (filter === 'All') return PRONUNCIATION_ITEMS;
    return PRONUNCIATION_ITEMS.filter((item) => item.cat === filter);
  }, [filter, vocab, customText]);

  const safeIdx = deck.length ? ((index % deck.length) + deck.length) % deck.length : 0;
  const current = deck[safeIdx];

  // Clean up mic on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      audioRef.current?.pause();
    };
  }, []);

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore if already stopped
      }
    }
  };

  const resetAttempt = () => {
    stopListening();
    setResult(null);
    setInterimText('');
    setMicError('');
    setManualHeard('');
    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    bestConfidenceRef.current = null;
  };

  const selectIndex = (nextIdx: number) => {
    resetAttempt();
    setIndex(nextIdx);
  };

  const handleShuffle = () => {
    if (deck.length <= 1) return;
    let next = Math.floor(Math.random() * deck.length);
    if (next === safeIdx) next = (next + 1) % deck.length;
    selectIndex(next);
  };

  const speakFallback = (text: string, rate: number) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = accent;
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  };

  const handleListen = async (rate: number) => {
    if (!current) return;

    // For normal-speed single words, prefer HD Free Dictionary audio if available
    if (rate >= 0.95 && current.isWord) {
      const key = current.target.toLowerCase();
      const matchedVocab = vocab.find((v) => v.word.toLowerCase() === key);
      let audioUrl = matchedVocab?.audioUrl || dictAudioCache[key] || '';

      if (!audioUrl) {
        try {
          const dict = await lookupDictionaryWord(current.target);
          if (dict.audioUrl) {
            audioUrl = dict.audioUrl;
            setDictAudioCache((prev) => ({ ...prev, [key]: dict.audioUrl }));
          }
        } catch {
          // Fall back to speechSynthesis smoothly
        }
      }

      if (audioUrl) {
        audioRef.current?.pause();
        const audio = new Audio(audioUrl);
        audio.playbackRate = rate;
        audioRef.current = audio;
        try {
          await audio.play();
          return;
        } catch {
          // Fall back to speechSynthesis
        }
      }
    }

    speakFallback(current.target, rate);
  };

  const finalizeCheck = (spoken: string, confidence: number | null) => {
    if (!current) return;
    const evaluation = evaluatePronunciation(current.target, spoken, confidence);
    setResult(evaluation);
    const entry: AttemptRecord = {
      id: `${Date.now()}`,
      target: current.target,
      heard: evaluation.heard || '(no speech)',
      score: evaluation.score,
      verdict: evaluation.verdict,
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setHistory((prev) => [entry, ...prev].slice(0, 6));
    if (evaluation.score >= 80) {
      onLogSuccess(current.displayLabel, evaluation.score);
    }

    // Track pronunciation slips & clear streak progress automatically
    const weak = evaluation.wordResults.filter((w) => w.status === 'missed' || w.status === 'close');
    if (weak.length > 0 && onRecordMistake) {
      weak.slice(0, 4).forEach((w) => {
        onRecordMistake(
          w.target,
          'pronunciation',
          w.status === 'close' && w.heard
            ? `Recognized as "${w.heard}" — practice slow (0.75×) and stress clearly.`
            : current.stress
            ? `Stress: ${current.stress}`
            : 'Missed in speech check — listen at 0.75× and repeat.'
        );
      });
    }
    const matched = evaluation.wordResults.filter((w) => w.status === 'correct').map((w) => w.target);
    if (matched.length > 0 && onClearProgress) {
      onClearProgress(matched);
    }
  };

  const handleStartMic = () => {
    if (!current) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError('Speech recognition is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }

    setMicError('');
    setResult(null);
    setInterimText('');
    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    bestConfidenceRef.current = null;

    const rec = new Ctor();
    rec.lang = accent;
    rec.interimResults = true;
    rec.continuous = !current.isWord;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const alt = res[0];
        if (!alt) continue;
        if (res.isFinal) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${alt.transcript}`.trim();
          if (typeof alt.confidence === 'number' && alt.confidence > 0) {
            bestConfidenceRef.current = alt.confidence;
          }
        } else {
          interim += alt.transcript;
        }
      }
      const combined = `${finalTranscriptRef.current} ${interim}`.trim();
      interimTranscriptRef.current = combined;
      setInterimText(combined);
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMicError('Microphone permission denied. Allow mic access in your browser address bar and retry.');
      } else if (event.error === 'no-speech') {
        setMicError('No speech detected. Speak clearly closer to the mic and try again.');
      } else if (event.error !== 'aborted') {
        setMicError(`Mic error (${event.error}). Try again or use manual check below.`);
      }
    };

    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      const transcript = finalTranscriptRef.current.trim() || interimTranscriptRef.current.trim();
      if (transcript) {
        finalizeCheck(transcript, bestConfidenceRef.current);
      }
    };

    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setMicError('Could not start microphone. Please try again.');
    }
  };

  const handleManualCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualHeard.trim()) return;
    finalizeCheck(manualHeard.trim(), null);
  };

  const avgScore =
    history.length > 0
      ? Math.round(history.reduce((sum, h) => sum + h.score, 0) / history.length)
      : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Practice Stage */}
      <div className="lg:col-span-8 space-y-4 min-w-0">
        <div className="surface-card p-4 sm:p-5 space-y-4">
          {/* Header & Accent Picker */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono-label text-[var(--muted)]">// Voice Clarity Coach</p>
              <h2 className="text-base font-semibold mt-0.5">Pronunciation Practice Studio</h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Pick a word or interview context, listen, then speak aloud to check clarity and accuracy.
              </p>
            </div>
            <div className="flex items-center gap-1" role="group" aria-label="Speech recognition accent">
              {ACCENT_OPTIONS.map((a) => (
                <button
                  key={a.code}
                  type="button"
                  className="chip"
                  aria-pressed={accent === a.code}
                  onClick={() => setAccent(a.code)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode Filter Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
            {FILTER_OPTIONS.map((f) => (
              <button
                key={f}
                type="button"
                className="chip"
                aria-pressed={filter === f}
                onClick={() => {
                  resetAttempt();
                  setFilter(f);
                  setIndex(0);
                }}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Custom text editor */}
          {filter === 'Custom' && (
            <div>
              <label htmlFor="custom-pron-target" className="block font-mono-label text-[var(--muted)] mb-1.5">
                // Type or paste any word or sentence to practice
              </label>
              <textarea
                id="custom-pron-target"
                rows={2}
                className="field-input resize-y"
                value={customText}
                onChange={(e) => {
                  setCustomText(e.target.value);
                  setResult(null);
                }}
                placeholder="Enter a tricky word or interview sentence..."
              />
            </div>
          )}

          {/* Active Prompt Card */}
          {current && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="badge badge-primary">{filter === 'My Vocab Deck' ? 'My Vocab' : current.cat}</span>
                  <span className="font-mono-label text-[var(--muted)] tabular">
                    {String(safeIdx + 1).padStart(2, '0')} / {String(deck.length).padStart(2, '0')}
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">{current.context}</span>
              </div>

              <div className="py-3 text-center space-y-2">
                <p
                  className={
                    current.isWord
                      ? 'font-dot text-3xl sm:text-5xl font-bold uppercase tracking-wider break-words'
                      : 'text-lg sm:text-2xl font-semibold leading-snug tracking-tight max-w-2xl mx-auto'
                  }
                >
                  {current.target}
                </p>

                {(current.stress || current.ipa) && (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                    {current.stress && (
                      <span className="badge badge-primary border-[var(--fg)]">{current.stress}</span>
                    )}
                    {current.ipa && (
                      <span className="font-mono text-[var(--muted)]">{current.ipa}</span>
                    )}
                  </div>
                )}

                <p className="text-xs text-[var(--muted)] max-w-xl mx-auto pt-1">
                  {current.tip}
                </p>
              </div>

              {/* Audio & Mic Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleListen(1.0)}
                >
                  <Volume2 className="w-4 h-4" /> Listen 1.0×
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleListen(0.75)}
                >
                  <Volume2 className="w-4 h-4" /> Slow 0.75×
                </button>

                {listening ? (
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={stopListening}
                  >
                    <span className="ndot ndot-live" style={{ background: '#ffffff' }} aria-hidden="true" />
                    <Square className="w-3.5 h-3.5 fill-current" /> Stop &amp; Check
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleStartMic}
                    disabled={!speechSupported}
                  >
                    <Mic className="w-4 h-4" /> Speak Now
                  </button>
                )}
              </div>

              {/* Live Mic & Audio Waveform Visualizer */}
              <MicVisualizer active={listening} accent={accent} transcript={interimText} />

              {!speechSupported && (
                <p className="text-center text-xs text-[var(--warning)]">
                  Browser SpeechRecognition isn&apos;t available here — use Chrome, Edge, or Safari for live mic checking, or test with the manual box below.
                </p>
              )}

              {micError && (
                <p role="alert" className="text-center text-xs text-[var(--error)]">
                  {micError}
                </p>
              )}

              {/* Navigation Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5">
                  <button type="button" className="btn-ghost" onClick={() => selectIndex(safeIdx - 1)}>
                    <ArrowLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => selectIndex(safeIdx + 1)}>
                    Next <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" className="btn-ghost" onClick={handleShuffle}>
                    <Shuffle className="w-3.5 h-3.5" /> Shuffle
                  </button>
                  {result && (
                    <button type="button" className="btn-ghost" onClick={resetAttempt}>
                      <RotateCcw className="w-3.5 h-3.5" /> Retry
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Evaluation Result Card */}
          {result && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-dot text-4xl font-bold tabular leading-none">
                    {String(result.score).padStart(2, '0')}%
                  </span>
                  <div className="space-y-1">
                    <span
                      className={`badge ${
                        result.verdict === 'clear'
                          ? 'badge-success'
                          : result.verdict === 'close'
                          ? 'badge-warning'
                          : 'badge-error'
                      }`}
                    >
                      {result.label}
                    </span>
                    {result.confidence !== null && (
                      <p className="font-mono-label text-[var(--muted)] tabular">
                        Mic confidence: {result.confidence}%
                      </p>
                    )}
                  </div>
                </div>
                <progress
                  className={result.verdict === 'clear' ? '' : 'bar-warning'}
                  value={result.score}
                  max={100}
                  aria-label="Pronunciation clarity score"
                />
              </div>

              <div className="text-xs space-y-1">
                <p className="font-mono-label text-[var(--muted)]">// What was recognized</p>
                <p className="text-sm font-medium">&ldquo;{result.heard || '—'}&rdquo;</p>
              </div>

              {/* Word-by-Word Alignment */}
              <div className="space-y-1.5">
                <p className="font-mono-label text-[var(--muted)]">// Word-by-word check</p>
                <div className="flex flex-wrap gap-2">
                  {result.wordResults.map((w, idx) => (
                    <span
                      key={`${w.target}_${idx}`}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                        w.status === 'correct'
                          ? 'border-[var(--fg)] bg-[var(--card)] text-[var(--fg)]'
                          : w.status === 'close'
                          ? 'border-[var(--warning)] bg-[color-mix(in_srgb,var(--warning)_14%,transparent)] text-[var(--fg)]'
                          : 'border-[var(--error)] bg-[color-mix(in_srgb,var(--error)_14%,transparent)] text-[var(--error)]'
                      }`}
                      title={
                        w.status === 'correct'
                          ? 'Matched clearly'
                          : w.status === 'close'
                          ? `Heard: ${w.heard}`
                          : 'Missed or unrecognized'
                      }
                    >
                      {w.status === 'correct' ? (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      ) : w.status === 'close' ? (
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <X className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{w.target}</span>
                      {w.status === 'close' && w.heard && (
                        <span className="font-mono text-[10px] opacity-80">({w.heard})</span>
                      )}
                    </span>
                  ))}
                  {result.extraWords.map((ew, idx) => (
                    <span
                      key={`extra_${ew}_${idx}`}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--muted)] px-2.5 py-1 text-xs font-medium text-[var(--fg)] opacity-85 line-through"
                    >
                      +{ew}
                    </span>
                  ))}
                </div>
              </div>

              {/* Actionable Feedback Tips */}
              <div className="border-t border-[var(--border-subtle)] pt-3 space-y-1 text-xs">
                <p className="font-mono-label text-[var(--muted)]">// Coaching tips</p>
                <ul className="list-disc pl-4 space-y-1 text-[var(--muted)]">
                  {result.tips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Manual Fallback / Dry-Run Tester */}
          <details className="study-item">
            <summary className="text-xs font-medium py-2.5">
              Test checker manually (if mic isn&apos;t available)
            </summary>
            <form onSubmit={handleManualCheck} className="px-4 pb-3.5 flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                className="field-input flex-1 text-xs"
                value={manualHeard}
                onChange={(e) => setManualHeard(e.target.value)}
                placeholder="Type what you spoke or heard to score against target..."
                aria-label="Manual transcript input"
              />
              <button type="submit" className="btn-secondary text-xs shrink-0">
                Check Match
              </button>
            </form>
          </details>

          <p className="font-mono-label text-[var(--muted)] leading-relaxed">
            Note: Uses browser SpeechRecognition to check spoken clarity &amp; word accuracy (not studio phoneme-level grading). Works best in Chrome, Edge, or Safari.
          </p>
        </div>
      </div>

      {/* Right Sidebar: Session Stats & Recent Attempts */}
      <div className="lg:col-span-4 lg:sticky lg:top-32 space-y-4 min-w-0">
        <div className="surface-card p-4 space-y-3">
          <p className="font-mono-label text-[var(--muted)]">// Session Score</p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-dot text-4xl font-bold tabular">
              {avgScore !== null ? `${String(avgScore).padStart(2, '0')}%` : '--'}
            </span>
            <span className="badge badge-neutral tabular">
              {history.length} {history.length === 1 ? 'try' : 'tries'}
            </span>
          </div>
          <progress
            className="bar-chart2"
            value={avgScore ?? 0}
            max={100}
            aria-label="Session average pronunciation score"
          />
          <p className="text-xs text-[var(--muted)]">
            Scoring 80% or higher automatically logs an English drill toward your daily goal and streak.
          </p>
        </div>

        <div className="surface-card p-4 space-y-3">
          <p className="font-mono-label text-[var(--muted)]">// Recent Attempts</p>
          {history.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-3">
              Your checked words and sentences will appear here. Hit <strong>Speak Now</strong> to start.
            </p>
          ) : (
            <div className="space-y-2">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg)] px-3 py-2 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{item.target}</span>
                    <span
                      className={`badge tabular ${
                        item.verdict === 'clear'
                          ? 'badge-success'
                          : item.verdict === 'close'
                          ? 'badge-warning'
                          : 'badge-error'
                      }`}
                    >
                      {item.score}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[var(--muted)]">
                    <span className="truncate">Heard: &ldquo;{item.heard}&rdquo;</span>
                    <span className="font-mono text-[10px] shrink-0 tabular">{item.at}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
