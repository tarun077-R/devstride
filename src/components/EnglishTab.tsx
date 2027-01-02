import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Volume2, Plus, Search, Loader2, Mic, MessageSquare } from 'lucide-react';
import type { DictionaryLookupResult, MistakeItem, VocabCard } from '../types';
import { lookupDictionaryWord } from '../api';
import { GRAMMAR_DRILLS, SPEAKING_PROMPTS } from '../data/drills';
import { analyzeEnglishText, type AnalysisResult } from '../utils/englishAnalyzer';
import { Modal } from './Modal';
import { PronunciationPractice } from './PronunciationPractice';
import { MistakesNotebook } from './MistakesNotebook';
import { RoleplayPanel } from './RoleplayPanel';

interface EnglishTabProps {
  vocab: VocabCard[];
  mistakes: MistakeItem[];
  vocabFilter: 'all' | 'learning' | 'mastered';
  vocabIndex: number;
  promptIndex: number;
  grammarIndex: number;
  grammarScore: { correct: number; total: number };
  onChangeVocabFilter: (f: 'all' | 'learning' | 'mastered') => void;
  onChangeVocabIndex: (i: number) => void;
  onToggleMastered: (id: string) => void;
  onAddVocab: (card: Omit<VocabCard, 'id' | 'mastered'>) => void;
  onUpdateVocab: (card: VocabCard) => void;
  onNextPrompt: () => void;
  onAnswerGrammar: (isCorrect: boolean) => void;
  onNextGrammar: () => void;
  onResetGrammar: () => void;
  onLogEnglishDrill: () => void;
  onLogPronunciation?: (label: string, score: number) => void;
  onRecordMistake: (term: string, kind: 'pronunciation' | 'phrasing', tip: string) => void;
  onAdvanceMistake: (id: string) => void;
  onClearMistakeTerms: (terms: string[]) => void;
  onDeleteMistake: (id: string) => void;
}

export function EnglishTab({
  vocab,
  mistakes,
  vocabFilter,
  vocabIndex,
  promptIndex,
  grammarIndex,
  grammarScore,
  onChangeVocabFilter,
  onChangeVocabIndex,
  onToggleMastered,
  onAddVocab,
  onUpdateVocab,
  onNextPrompt,
  onAnswerGrammar,
  onNextGrammar,
  onResetGrammar,
  onLogEnglishDrill,
  onLogPronunciation,
  onRecordMistake,
  onAdvanceMistake,
  onClearMistakeTerms,
  onDeleteMistake,
}: EnglishTabProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [englishView, setEnglishView] = useState<'studio' | 'pronunciation' | 'roleplay'>('studio');
  const [revealed, setRevealed] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Add-word modal state
  const [newWord, setNewWord] = useState('');
  const [newPos, setNewPos] = useState('Adjective');
  const [newIpa, setNewIpa] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newUpgrade, setNewUpgrade] = useState('');
  const [newAudioUrl, setNewAudioUrl] = useState('');
  const [newSynonyms, setNewSynonyms] = useState<string[]>([]);
  const [modalLookupLoading, setModalLookupLoading] = useState(false);
  const [modalLookupError, setModalLookupError] = useState('');

  // Quick dictionary lookup bar state
  const [searchWord, setSearchWord] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResult, setSearchResult] = useState<DictionaryLookupResult | null>(null);
  const [enrichingCard, setEnrichingCard] = useState(false);

  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [speakSecs, setSpeakSecs] = useState(120);
  const [speakRunning, setSpeakRunning] = useState(false);
  const [draft, setDraft] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);

  useEffect(() => {
    if (!speakRunning) return;
    const id = window.setInterval(() => {
      setSpeakSecs((prev) => {
        if (prev <= 1) {
          setSpeakRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [speakRunning]);

  const filtered = vocab.filter((v) => {
    if (vocabFilter === 'learning') return !v.mastered;
    if (vocabFilter === 'mastered') return v.mastered;
    return true;
  });

  const safeIdx = filtered.length ? ((vocabIndex % filtered.length) + filtered.length) % filtered.length : 0;
  const currentCard = filtered[safeIdx];
  const masteredTotal = vocab.filter((v) => v.mastered).length;

  const prompt = SPEAKING_PROMPTS[promptIndex % SPEAKING_PROMPTS.length];
  const drill = GRAMMAR_DRILLS[grammarIndex % GRAMMAR_DRILLS.length];

  const playPronunciation = (word: string, audioUrl?: string, example?: string) => {
    if (audioUrl) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      audio.play().catch(() => {
        fallbackSpeak(word, example);
      });
      return;
    }
    fallbackSpeak(word, example);
  };

  const fallbackSpeak = (word: string, example?: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(example ? `${word}. ${example}` : word);
    utter.lang = 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  const handleQuickLookup = async (e: FormEvent) => {
    e.preventDefault();
    const clean = searchWord.trim();
    if (!clean) return;
    setSearchLoading(true);
    setSearchError('');
    try {
      const res = await lookupDictionaryWord(clean);
      setSearchResult(res);
    } catch (err) {
      setSearchResult(null);
      setSearchError(err instanceof Error ? err.message : 'Dictionary lookup failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSaveLookupResult = (res: DictionaryLookupResult) => {
    onAddVocab({
      word: res.word.charAt(0).toUpperCase() + res.word.slice(1),
      pos: res.partOfSpeech ? res.partOfSpeech.charAt(0).toUpperCase() + res.partOfSpeech.slice(1) : 'Word',
      ipa: res.phonetic,
      meaning: res.meaning,
      example: res.example,
      upgrade: res.synonyms.length ? `Synonyms: ${res.synonyms.slice(0, 4).join(', ')}` : '',
      audioUrl: res.audioUrl || undefined,
      synonyms: res.synonyms.length ? res.synonyms : undefined,
    });
    setSearchResult(null);
    setSearchWord('');
    setRevealed(true);
  };

  const handleModalLookup = async () => {
    const clean = newWord.trim();
    if (!clean) {
      setModalLookupError('Type a word first.');
      return;
    }
    setModalLookupLoading(true);
    setModalLookupError('');
    try {
      const res = await lookupDictionaryWord(clean);
      setNewWord(res.word.charAt(0).toUpperCase() + res.word.slice(1));
      if (res.partOfSpeech) {
        const cap = res.partOfSpeech.charAt(0).toUpperCase() + res.partOfSpeech.slice(1);
        setNewPos(cap);
      }
      setNewIpa(res.phonetic);
      if (res.meaning) setNewMeaning(res.meaning);
      if (res.example) setNewExample(res.example);
      if (res.synonyms.length && !newUpgrade) {
        setNewUpgrade(`Synonyms: ${res.synonyms.slice(0, 4).join(', ')}`);
      }
      setNewAudioUrl(res.audioUrl);
      setNewSynonyms(res.synonyms);
    } catch (err) {
      setModalLookupError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setModalLookupLoading(false);
    }
  };

  const handleEnrichCurrentCard = async () => {
    if (!currentCard) return;
    setEnrichingCard(true);
    try {
      const res = await lookupDictionaryWord(currentCard.word);
      onUpdateVocab({
        ...currentCard,
        ipa: currentCard.ipa || res.phonetic,
        audioUrl: res.audioUrl || currentCard.audioUrl,
        synonyms: res.synonyms.length ? res.synonyms : currentCard.synonyms,
      });
      if (res.audioUrl) {
        playPronunciation(currentCard.word, res.audioUrl);
      }
    } catch {
      fallbackSpeak(currentCard.word, revealed ? currentCard.example : undefined);
    } finally {
      setEnrichingCard(false);
    }
  };

  const handleAddVocab = (e: FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newMeaning.trim()) return;
    onAddVocab({
      word: newWord.trim(),
      pos: newPos,
      ipa: newIpa.trim(),
      meaning: newMeaning.trim(),
      example: newExample.trim(),
      upgrade: newUpgrade.trim(),
      audioUrl: newAudioUrl || undefined,
      synonyms: newSynonyms.length ? newSynonyms : undefined,
    });
    setNewWord('');
    setNewIpa('');
    setNewMeaning('');
    setNewExample('');
    setNewUpgrade('');
    setNewAudioUrl('');
    setNewSynonyms([]);
    setModalLookupError('');
    setModalOpen(false);
    setRevealed(true);
  };

  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const mm = String(Math.floor(speakSecs / 60)).padStart(2, '0');
  const ss = String(speakSecs % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--card)] p-1 overflow-x-auto no-scrollbar max-w-full" role="group" aria-label="English practice mode">
          <button
            type="button"
            className="chip border-0 shrink-0"
            aria-pressed={englishView === 'studio'}
            onClick={() => setEnglishView('studio')}
          >
            Vocab &amp; Speaking
          </button>
          <button
            type="button"
            className="chip border-0 shrink-0"
            aria-pressed={englishView === 'pronunciation'}
            onClick={() => setEnglishView('pronunciation')}
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            Pronunciation
          </button>
          <button
            type="button"
            className="chip border-0 shrink-0"
            aria-pressed={englishView === 'roleplay'}
            onClick={() => setEnglishView('roleplay')}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            Roleplay
          </button>
        </div>
        <span className="font-mono-label text-[var(--muted)]">
          {englishView === 'pronunciation'
            ? '// SPEAK & VERIFY CLARITY'
            : englishView === 'roleplay'
            ? '// WORK & LIFE SCENARIOS'
            : '// DICTIONARY + FLUENCY'}
        </span>
      </div>

      {englishView === 'pronunciation' ? (
        <PronunciationPractice
          vocab={vocab}
          onLogSuccess={(label, score) => onLogPronunciation?.(label, score)}
          onRecordMistake={onRecordMistake}
          onClearProgress={onClearMistakeTerms}
        />
      ) : englishView === 'roleplay' ? (
        <RoleplayPanel
          onLogDrill={onLogEnglishDrill}
          onRecordMistake={onRecordMistake}
        />
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-4 min-w-0">
        {/* Live Dictionary Search */}
        <div className="surface-card p-4 space-y-3">
          <div>
            <h2 className="text-base font-semibold">Live Dictionary &amp; Pronunciation Lookup</h2>
            <p className="text-xs text-[var(--muted)]">
              Search any English word via the Free Dictionary API for IPA, real audio, definitions, and examples.
            </p>
          </div>
          <form onSubmit={(e) => void handleQuickLookup(e)} className="flex gap-2">
            <input
              type="search"
              className="field-input flex-1"
              value={searchWord}
              onChange={(e) => setSearchWord(e.target.value)}
              placeholder="Look up any word (e.g., ephemeral, ubiquitous, succinct)..."
              aria-label="Dictionary word search"
            />
            <button type="submit" className="btn-primary text-xs shrink-0" disabled={searchLoading}>
              {searchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Lookup
            </button>
          </form>

          {searchError && (
            <p role="alert" className="text-xs text-[var(--error)]">{searchError}</p>
          )}

          {searchResult && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-semibold capitalize">{searchResult.word}</span>
                  {searchResult.phonetic && (
                    <span className="font-mono text-[var(--muted)]">{searchResult.phonetic}</span>
                  )}
                  {searchResult.partOfSpeech && (
                    <span className="badge badge-primary">{searchResult.partOfSpeech}</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={() => playPronunciation(searchResult.word, searchResult.audioUrl, searchResult.example)}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {searchResult.audioUrl ? 'Play Audio' : 'Speak'}
                  </button>
                  <button
                    type="button"
                    className="btn-primary text-xs"
                    onClick={() => handleSaveLookupResult(searchResult)}
                  >
                    <Plus className="w-3.5 h-3.5" /> Save to Deck
                  </button>
                </div>
              </div>
              <p className="text-sm">{searchResult.meaning}</p>
              {searchResult.example && (
                <p className="italic text-[var(--muted)]">&ldquo;{searchResult.example}&rdquo;</p>
              )}
              {searchResult.synonyms.length > 0 && (
                <p className="text-[var(--muted)]">
                  <strong>Synonyms:</strong> {searchResult.synonyms.join(', ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Flashcard Deck */}
        <div className="surface-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Tech &amp; Interview Vocabulary</h2>
              <p className="text-xs text-[var(--muted)]">Master precise words that make your explanations clear and confident.</p>
            </div>
            <button type="button" className="btn-secondary text-xs" onClick={() => setModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Word
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['all', 'learning', 'mastered'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className="chip capitalize"
                  aria-pressed={vocabFilter === f}
                  onClick={() => {
                    onChangeVocabFilter(f);
                    setRevealed(false);
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
            <span className="text-xs text-[var(--muted)] tabular">{masteredTotal} / {vocab.length} mastered</span>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 min-h-[14rem] flex flex-col justify-between gap-4">
            {!currentCard ? (
              <p className="text-center text-sm text-[var(--muted)] py-8">No words match this filter yet.</p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${currentCard.mastered ? 'badge-success' : 'badge-neutral'}`}>
                      {currentCard.mastered ? 'Mastered' : 'Learning'}
                    </span>
                    <span className="text-xs text-[var(--muted)] tabular">Card {safeIdx + 1} / {filtered.length}</span>
                  </div>
                  <span className="text-xs text-[var(--muted)]">{currentCard.pos}</span>
                </div>

                <div className="text-center space-y-1.5 py-3">
                  <p className="font-dot text-3xl sm:text-4xl font-bold tracking-wider uppercase">{currentCard.word}</p>
                  {currentCard.ipa && <p className="text-xs text-[var(--muted)] font-mono">{currentCard.ipa}</p>}
                  {currentCard.audioUrl && (
                    <span className="badge badge-warning text-[10px] mt-1">● HD Audio</span>
                  )}
                </div>

                {revealed ? (
                  <div className="border-t border-[var(--border)] pt-3 space-y-2 text-sm">
                    <p><strong>Meaning:</strong> {currentCard.meaning}</p>
                    {currentCard.example && <p className="text-[var(--muted)] italic">&ldquo;{currentCard.example}&rdquo;</p>}
                    {currentCard.upgrade && <span className="badge badge-primary">{currentCard.upgrade}</span>}
                    {currentCard.synonyms && currentCard.synonyms.length > 0 && (
                      <p className="text-xs text-[var(--muted)]">
                        <strong>Synonyms:</strong> {currentCard.synonyms.join(', ')}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="text-center">
                    <button type="button" className="btn-secondary text-xs" onClick={() => setRevealed(true)}>
                      Show Meaning &amp; Interview Example
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  onChangeVocabIndex(safeIdx - 1);
                  setRevealed(false);
                }}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  onChangeVocabIndex(safeIdx + 1);
                  setRevealed(false);
                }}
              >
                Next →
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-ghost"
                disabled={!currentCard || enrichingCard}
                onClick={() => {
                  if (!currentCard) return;
                  if (currentCard.audioUrl) {
                    playPronunciation(currentCard.word, currentCard.audioUrl);
                  } else {
                    void handleEnrichCurrentCard();
                  }
                }}
              >
                {enrichingCard ? <Loader2 className="w-4 h-4 animate-spin" /> : <Volume2 className="w-4 h-4" />}
                Listen
              </button>
              <button
                type="button"
                className="btn-primary text-xs"
                disabled={!currentCard}
                onClick={() => currentCard && onToggleMastered(currentCard.id)}
              >
                {currentCard?.mastered ? 'Unmark Mastered' : 'Mark Mastered'}
              </button>
            </div>
          </div>
        </div>

        {/* Speaking & Writing Studio */}
        <div className="surface-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Speaking &amp; Writing Practice</h2>
              <p className="text-xs text-[var(--muted)]">Answer out loud in 2 minutes, then write it out to catch filler words.</p>
            </div>
            <button type="button" className="btn-secondary text-xs" onClick={onNextPrompt}>New Prompt</button>
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-1.5">
            <span className="badge badge-primary">{prompt.cat}</span>
            <p className="text-sm font-medium">{prompt.prompt}</p>
            <p className="text-xs text-[var(--muted)]">Tip: {prompt.tip}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-dot text-2xl font-bold tabular tracking-wider inline-flex items-center gap-2">
              {speakRunning && <span className="ndot ndot-live" aria-hidden="true" />}
              {mm}:{ss}
            </span>
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => {
                if (speakSecs === 0) setSpeakSecs(120);
                setSpeakRunning((r) => !r);
              }}
            >
              {speakRunning ? 'Pause Timer' : 'Start 2m Timer'}
            </button>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => {
                setSpeakRunning(false);
                setSpeakSecs(120);
              }}
            >
              Reset
            </button>
          </div>

          <div>
            <label htmlFor="practice-draft" className="block text-xs font-medium text-[var(--muted)] mb-1">
              Write your answer
            </label>
            <textarea
              id="practice-draft"
              rows={4}
              className="field-input resize-y"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Start with your main point first..."
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--muted)] tabular">{wordCount} words</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-primary text-xs"
                onClick={() => {
                  if (!draft.trim()) return;
                  const res = analyzeEnglishText(draft);
                  setAnalysis(res);
                  res.findings.forEach((f) => onRecordMistake(f.match, 'phrasing', f.fix));
                }}
              >
                Check Fluency &amp; Fillers
              </button>
              <button type="button" className="btn-secondary text-xs" onClick={onLogEnglishDrill}>
                Log Drill Done
              </button>
            </div>
          </div>

          {analysis && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 pb-2 border-b border-[var(--border-subtle)] tabular">
                <span><strong>{analysis.words}</strong> words</span>
                <span><strong>{analysis.sentences}</strong> sentences</span>
                <span>
                  Avg <strong>{analysis.avgWords}</strong> words/sentence{' '}
                  <span className={`badge ml-1 ${analysis.avgWords > 24 ? 'badge-warning' : 'badge-success'}`}>
                    {analysis.avgWords > 24 ? 'Split long sentences' : 'Clear pacing'}
                  </span>
                </span>
              </div>
              {analysis.findings.length === 0 ? (
                <p className="text-[var(--success)] font-medium">Clean phrasing! No filler words or common slips detected.</p>
              ) : (
                <div className="space-y-1.5">
                  <p className="font-medium">{analysis.findings.length} suggestion{analysis.findings.length > 1 ? 's' : ''} to sharpen your phrasing:</p>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--muted)]">
                    {analysis.findings.map((f) => (
                      <li key={f.match}>
                        <strong className="text-[var(--fg)]">&ldquo;{f.match}&rdquo;</strong> ({f.count}×) — {f.fix}
                      </li>
                    ))}
                  </ul>
                  <p className="pt-2 border-t border-[var(--border-subtle)] leading-relaxed">
                    {analysis.segments.map((seg, idx) =>
                      seg.flagged ? (
                        <mark key={idx} className="filler-mark">{seg.text}</mark>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      )
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Grammar quiz + Mistakes Notebook + phrasebook */}
      <div className="lg:col-span-5 space-y-4 min-w-0">
        <MistakesNotebook
          mistakes={mistakes}
          onAdvance={onAdvanceMistake}
          onDelete={onDeleteMistake}
          onPracticePronunciation={() => setEnglishView('pronunciation')}
        />
        <div className="surface-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Quick Grammar Drill</h2>
            <span className="badge badge-neutral tabular">Score: {grammarScore.correct}/{grammarScore.total}</span>
          </div>
          <p className="text-sm font-medium">
            {(grammarIndex % GRAMMAR_DRILLS.length) + 1}/{GRAMMAR_DRILLS.length}: {drill.q}
          </p>
          <div className="space-y-2">
            {drill.options.map((opt, idx) => {
              let cls = 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)]';
              if (pickedOpt !== null) {
                if (idx === drill.ans) cls = 'border-[var(--success)] bg-[color-mix(in_srgb,var(--success)_12%,transparent)]';
                else if (idx === pickedOpt) cls = 'border-[var(--error)] bg-[color-mix(in_srgb,var(--error)_12%,transparent)]';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={pickedOpt !== null}
                  onClick={() => {
                    setPickedOpt(idx);
                    onAnswerGrammar(idx === drill.ans);
                  }}
                  className={`w-full text-left text-xs p-3 rounded-lg border transition-colors cursor-pointer ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {pickedOpt !== null && (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
              <strong className={pickedOpt === drill.ans ? 'text-[var(--success)]' : 'text-[var(--error)]'}>
                {pickedOpt === drill.ans ? 'Great choice! ' : 'Not quite: '}
              </strong>
              {drill.explain}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              className="btn-secondary text-xs"
              onClick={() => {
                setPickedOpt(null);
                onNextGrammar();
              }}
            >
              Next Question →
            </button>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => {
                setPickedOpt(null);
                onResetGrammar();
              }}
            >
              Reset Score
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-sm font-semibold px-1">Interview Phrasebook</h2>
          <details className="study-item">
            <summary className="text-sm font-medium">Clarifying requirements before coding</summary>
            <div className="px-4 pb-3.5 text-xs space-y-2 text-[var(--muted)]">
              <p><strong className="text-[var(--fg)]">&ldquo;Just to make sure I understand the scope...&rdquo;</strong> — confirms assumptions early.</p>
              <p><strong className="text-[var(--fg)]">&ldquo;Should I optimize for read latency or write throughput here?&rdquo;</strong></p>
              <p><strong className="text-[var(--fg)]">&ldquo;How should we handle empty or malformed inputs?&rdquo;</strong></p>
            </div>
          </details>
          <details className="study-item">
            <summary className="text-sm font-medium">Thinking aloud while solving DSA</summary>
            <div className="px-4 pb-3.5 text-xs space-y-2 text-[var(--muted)]">
              <p><strong className="text-[var(--fg)]">&ldquo;Let me start with the brute-force approach to establish correctness...&rdquo;</strong></p>
              <p><strong className="text-[var(--fg)]">&ldquo;The bottleneck is the nested lookup. We can trade space for time using a hash map.&rdquo;</strong></p>
              <p><strong className="text-[var(--fg)]">&ldquo;Let me dry-run this edge case step by step.&rdquo;</strong></p>
            </div>
          </details>
          <details className="study-item">
            <summary className="text-sm font-medium">Common phrasing upgrades</summary>
            <div className="px-4 pb-3.5 text-xs space-y-2 text-[var(--muted)]">
              <p>Instead of <em>&ldquo;revert back&rdquo;</em> → <strong className="text-[var(--fg)]">&ldquo;get back to you&rdquo;</strong></p>
              <p>Instead of <em>&ldquo;discuss about&rdquo;</em> → <strong className="text-[var(--fg)]">&ldquo;discuss&rdquo;</strong></p>
              <p>Instead of <em>&ldquo;I am having 2 years experience&rdquo;</em> → <strong className="text-[var(--fg)]">&ldquo;I have two years of experience&rdquo;</strong></p>
              <p>Instead of <em>&ldquo;cope up with&rdquo;</em> → <strong className="text-[var(--fg)]">&ldquo;keep up with&rdquo;</strong></p>
            </div>
          </details>
        </div>
      </div>

      <Modal open={modalOpen} title="Add Vocabulary Word" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAddVocab} className="space-y-3">
          <div>
            <label htmlFor="v-word" className="block text-xs text-[var(--muted)] mb-1">Word or Phrase</label>
            <div className="flex gap-2">
              <input
                id="v-word"
                className="field-input flex-1"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                required
                placeholder="e.g., Idempotent"
              />
              <button
                type="button"
                className="btn-secondary text-xs shrink-0"
                onClick={() => void handleModalLookup()}
                disabled={modalLookupLoading}
              >
                {modalLookupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Auto-fill
              </button>
            </div>
            {modalLookupError && (
              <p className="text-xs text-[var(--error)] mt-1">{modalLookupError}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="v-pos" className="block text-xs text-[var(--muted)] mb-1">Part of Speech</label>
              <input id="v-pos" className="field-input" value={newPos} onChange={(e) => setNewPos(e.target.value)} placeholder="Adjective" />
            </div>
            <div>
              <label htmlFor="v-ipa" className="block text-xs text-[var(--muted)] mb-1">Phonetic (IPA)</label>
              <input id="v-ipa" className="field-input font-mono text-xs" value={newIpa} onChange={(e) => setNewIpa(e.target.value)} placeholder="/præɡˈmætɪk/" />
            </div>
          </div>

          <div>
            <label htmlFor="v-meaning" className="block text-xs text-[var(--muted)] mb-1">Simple Meaning</label>
            <input id="v-meaning" className="field-input" value={newMeaning} onChange={(e) => setNewMeaning(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="v-example" className="block text-xs text-[var(--muted)] mb-1">Example sentence</label>
            <textarea id="v-example" rows={2} className="field-input" value={newExample} onChange={(e) => setNewExample(e.target.value)} />
          </div>
          <div>
            <label htmlFor="v-upgrade" className="block text-xs text-[var(--muted)] mb-1">Upgrade tip / synonyms (optional)</label>
            <input id="v-upgrade" className="field-input" value={newUpgrade} onChange={(e) => setNewUpgrade(e.target.value)} />
          </div>

          {newAudioUrl && (
            <div className="flex items-center justify-between rounded-lg bg-[var(--bg)] border border-[var(--border-subtle)] px-3 py-2 text-xs">
              <span className="text-[var(--success)] font-medium">Pronunciation audio attached</span>
              <button
                type="button"
                className="btn-ghost text-xs py-1"
                onClick={() => playPronunciation(newWord, newAudioUrl)}
              >
                <Volume2 className="w-3.5 h-3.5" /> Preview
              </button>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary">Add Word</button>
          </div>
        </form>
      </Modal>
    </div>
      )}
    </div>
  );
}
