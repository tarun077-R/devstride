import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';

interface MicVisualizerProps {
  active: boolean;
  accent: string;
  transcript: string;
}

const BAR_COUNT = 21; // odd count for clean symmetric center peak

export function MicVisualizer({ active, accent, transcript }: MicVisualizerProps) {
  const [levels, setLevels] = useState<number[]>(() => new Array(BAR_COUNT).fill(0.14));
  const [peakPct, setPeakPct] = useState(0);
  const [liveAudio, setLiveAudio] = useState(false);

  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!active) {
      setLiveAudio(false);
      setPeakPct(0);
      setLevels(new Array(BAR_COUNT).fill(0.14));
      return;
    }

    let cancelled = false;

    const cleanup = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };

    const startAnalyser = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setLiveAudio(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        ctxRef.current = ctx;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        setLiveAudio(true);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);

          // Mirror spectrum symmetrically outward from the center bar
          const half = Math.floor(BAR_COUNT / 2);
          const next = new Array<number>(BAR_COUNT);
          let sum = 0;
          for (let i = 0; i <= half; i++) {
            const bin = Math.min(data.length - 1, Math.floor((i / (half + 1)) * (data.length * 0.75)));
            const norm = Math.max(0.12, Math.min(1, data[bin] / 215));
            sum += data[bin] / 255;
            next[half - i] = norm;
            next[half + i] = norm;
          }

          const avgLevel = Math.min(100, Math.round((sum / (half + 1)) * 135));
          setPeakPct(avgLevel);
          setLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Gracefully fall back to CSS waveform animation if getUserMedia is unavailable
        if (!cancelled) setLiveAudio(false);
      }
    };

    void startAnalyser();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [active]);

  if (!active) return null;

  const haloScale = liveAudio ? 1 + (peakPct / 100) * 0.55 : 1.18;

  return (
    <div
      className="rounded-2xl border border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_7%,var(--card))] p-4 sm:p-5 space-y-4"
      role="status"
      aria-live="polite"
    >
      {/* Top Status Strip */}
      <div className="flex items-center justify-between gap-2 font-mono-label">
        <span className="inline-flex items-center gap-1.5 text-[var(--primary)] font-semibold">
          <span className="ndot ndot-live" aria-hidden="true" />
          REC // {accent}
        </span>
        <span className="text-[var(--muted)] tabular">
          {liveAudio ? `LEVEL ${String(peakPct).padStart(2, '0')}%` : 'ANIMATED MIC'}
        </span>
      </div>

      {/* Central Pulsing Mic + Symmetric Equalizer Bars */}
      <div className="flex flex-col items-center gap-4">
        <div className="relative flex items-center justify-center w-20 h-20">
          {/* Outer breathing ring */}
          <span
            className={`absolute inset-0 rounded-full border border-[var(--primary)] opacity-45 ${
              liveAudio ? '' : 'mic-ring-fallback'
            }`}
            style={
              liveAudio
                ? { transform: `scale(${haloScale})`, transition: 'transform 80ms linear' }
                : undefined
            }
            aria-hidden="true"
          />
          {/* Secondary faint glyph ring */}
          <span
            className="absolute inset-1.5 rounded-full border border-dashed border-[var(--primary)] opacity-55 mic-ring-spin"
            aria-hidden="true"
          />
          {/* Core red mic button badge */}
          <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--primary)] text-white shadow-sm">
            <Mic className="w-5 h-5" aria-hidden="true" />
          </span>
        </div>

        {/* 21-Bar Symmetric Equalizer */}
        <div
          className="flex items-center justify-center gap-1 sm:gap-1.5 h-12 w-full max-w-sm px-2"
          aria-hidden="true"
        >
          {levels.map((val, idx) => {
            const distFromCenter = Math.abs(idx - Math.floor(BAR_COUNT / 2));
            const heightPct = liveAudio ? Math.round(val * 100) : 25;
            const isPeak = liveAudio && val > 0.62;
            const isCenterZone = distFromCenter <= 3;

            return (
              <span
                key={idx}
                className={`w-1.5 sm:w-2 rounded-full ${liveAudio ? '' : 'mic-eq-fallback'}`}
                style={{
                  height: liveAudio ? `${Math.max(14, heightPct)}%` : undefined,
                  minHeight: '6px',
                  background: isPeak
                    ? 'var(--primary)'
                    : isCenterZone
                    ? 'var(--fg)'
                    : 'var(--muted)',
                  opacity: liveAudio ? (isPeak ? 1 : 0.4 + val * 0.6) : undefined,
                  transition: liveAudio ? 'height 70ms linear, background-color 120ms ease' : undefined,
                  animationDelay: liveAudio ? undefined : `${distFromCenter * 0.08}s`,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Live Interim Transcript */}
      <div className="border-t border-[var(--border-subtle)] pt-3 text-center space-y-1">
        <p className="font-mono-label text-[var(--muted)]">// Live transcript</p>
        <p className="text-sm font-medium min-h-[1.35rem] break-words">
          {transcript || 'Speak clearly into your microphone...'}
        </p>
      </div>
    </div>
  );
}
