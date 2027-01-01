import { useEffect, useRef, useState } from 'react';

interface MicVisualizerProps {
  active: boolean;
  accent: string;
  transcript: string;
}

const SIDE_BARS = 8;

export function MicVisualizer({ active, accent, transcript }: MicVisualizerProps) {
  const [sideLevels, setSideLevels] = useState<number[]>(() => new Array(SIDE_BARS).fill(0.18));
  const [voiceLevel, setVoiceLevel] = useState(0); // 0..100
  const [liveAudio, setLiveAudio] = useState(false);

  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!active) {
      setLiveAudio(false);
      setVoiceLevel(0);
      setSideLevels(new Array(SIDE_BARS).fill(0.18));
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

          const next = new Array<number>(SIDE_BARS);
          let sum = 0;
          for (let i = 0; i < SIDE_BARS; i++) {
            const bin = Math.min(data.length - 1, Math.floor((i / SIDE_BARS) * (data.length * 0.75)));
            const norm = Math.max(0.14, Math.min(1, data[bin] / 210));
            sum += data[bin] / 255;
            next[i] = norm;
          }

          const avg = Math.min(100, Math.round((sum / SIDE_BARS) * 145));
          setVoiceLevel(avg);
          setSideLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Gracefully fall back to CSS animation when mic stream isn't accessible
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

  // Dynamic fill height inside the big condenser mic grille (y goes from 90 down to 14)
  const grilleHeight = 76;
  const fillPct = liveAudio ? Math.max(12, voiceLevel) : 68;
  const fillH = (fillPct / 100) * grilleHeight;
  const fillY = 90 - fillH;
  const isLoud = liveAudio && voiceLevel > 58;
  const outerPulseScale = liveAudio ? 1 + (voiceLevel / 100) * 0.42 : 1.2;

  return (
    <div
      className="rounded-2xl border border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_6%,var(--card))] p-5 space-y-4 overflow-hidden"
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
          {liveAudio ? `INPUT ${String(voiceLevel).padStart(2, '0')}%` : 'LIVE MIC ACTIVE'}
        </span>
      </div>

      {/* Big Realistic Studio Condenser Mic + Side Waveforms */}
      <div className="relative flex items-center justify-center gap-4 sm:gap-7 py-2">
        {/* Left Equalizer Bars */}
        <div className="hidden sm:flex items-center gap-1.5 h-24" aria-hidden="true">
          {[...sideLevels].reverse().map((val, idx) => {
            const peak = liveAudio && val > 0.6;
            return (
              <span
                key={`l_${idx}`}
                className={`w-1.5 rounded-full ${liveAudio ? '' : 'mic-eq-fallback'}`}
                style={{
                  height: liveAudio ? `${Math.max(16, Math.round(val * 100))}%` : undefined,
                  minHeight: '8px',
                  background: peak ? 'var(--primary)' : 'var(--fg)',
                  opacity: liveAudio ? (peak ? 1 : 0.32 + val * 0.58) : undefined,
                  transition: liveAudio ? 'height 70ms linear, background-color 120ms ease' : undefined,
                  animationDelay: liveAudio ? undefined : `${(SIDE_BARS - idx) * 0.08}s`,
                }}
              />
            );
          })}
        </div>

        {/* Center Big Studio Condenser Mic SVG */}
        <div className="relative flex items-center justify-center w-40 h-44 shrink-0">
          {/* Expanding Sonar / Glyph Soundwave Rings centered on mic capsule */}
          <span
            className="absolute top-1 left-1/2 -translate-x-1/2 w-28 h-28 rounded-full border border-[var(--primary)] mic-wave-ring"
            aria-hidden="true"
          />
          <span
            className="absolute top-1 left-1/2 -translate-x-1/2 w-28 h-28 rounded-full border border-[var(--primary)] mic-wave-ring-delay"
            aria-hidden="true"
          />
          {liveAudio && (
            <span
              className="absolute top-1 left-1/2 -translate-x-1/2 w-28 h-28 rounded-full border-2 border-[var(--primary)] opacity-35"
              style={{
                transform: `translateX(-50%) scale(${outerPulseScale.toFixed(3)})`,
                transition: 'transform 75ms linear',
              }}
              aria-hidden="true"
            />
          )}

          <svg
            viewBox="0 0 140 168"
            className="relative z-10 w-36 h-44"
            role="img"
            aria-label="Active studio microphone responding to your voice"
          >
            <defs>
              {/* Clip path matching the rounded studio mic head */}
              <clipPath id="big-mic-head-clip">
                <rect x="44" y="14" width="52" height="76" rx="26" />
              </clipPath>
              {/* Authentic Nothing-style circular dot-matrix mesh */}
              <pattern id="mic-mesh-dots" width="7" height="7" patternUnits="userSpaceOnUse">
                <circle cx="3.5" cy="3.5" r="1.35" fill="var(--bg)" opacity="0.78" />
              </pattern>
              {/* Vertical VU meter glow gradient inside the grille */}
              <linearGradient id="mic-vu-grad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor={isLoud ? '#d71921' : 'var(--fg)'} stopOpacity="0.92" />
                <stop offset="65%" stopColor="#d71921" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ff3b30" stopOpacity="1" />
              </linearGradient>
            </defs>

            {/* Mic Head Outer Capsule */}
            <rect
              x="40"
              y="10"
              width="60"
              height="84"
              rx="30"
              fill="var(--card)"
              stroke={isLoud ? '#d71921' : 'var(--fg)'}
              strokeWidth="2.5"
            />

            {/* Grille Inner Cavity */}
            <rect x="44" y="14" width="52" height="76" rx="26" fill="var(--surface)" />

            {/* Live Rising VU Audio Fill inside the Mic Capsule */}
            <g clipPath="url(#big-mic-head-clip)">
              <rect
                x="44"
                y={fillY}
                width="52"
                height={fillH}
                fill="url(#mic-vu-grad)"
                className={liveAudio ? '' : 'mic-grille-fill-fallback'}
                style={
                  liveAudio
                    ? { transition: 'y 75ms linear, height 75ms linear' }
                    : undefined
                }
              />
              {/* Dotted mesh overlay punched over the rising glow */}
              <rect x="44" y="14" width="52" height="76" fill="url(#mic-mesh-dots)" />
              {/* Center horizontal metallic seam band */}
              <line x1="42" y1="53" x2="98" y2="53" stroke="var(--fg)" strokeWidth="2" opacity="0.35" />
            </g>

            {/* Lower Mic Body Collar + Recording LED */}
            <rect x="44" y="90" width="52" height="22" rx="6" fill="var(--card)" stroke="var(--border)" strokeWidth="2" />
            <circle cx="70" cy="101" r="3.5" fill="#d71921" className="ndot-live" />
            <line x1="53" y1="101" x2="60" y2="101" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="80" y1="101" x2="87" y2="101" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round" />

            {/* Industrial U-Shape Yoke Mount */}
            <path
              d="M27 64 V88 C27 113 46 128 70 128 C94 128 113 113 113 88 V64"
              fill="none"
              stroke="var(--fg)"
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* Side Thumbscrew Knobs */}
            <rect x="19" y="61" width="12" height="9" rx="3" fill="var(--fg)" />
            <rect x="109" y="61" width="12" height="9" rx="3" fill="var(--fg)" />
            <line x1="31" y1="65.5" x2="40" y2="65.5" stroke="var(--fg)" strokeWidth="3" />
            <line x1="100" y1="65.5" x2="109" y2="65.5" stroke="var(--fg)" strokeWidth="3" />

            {/* Stand Neck & Heavy Desk Base */}
            <rect x="66" y="128" width="8" height="22" fill="var(--fg)" />
            <rect x="34" y="149" width="72" height="8" rx="4" fill="var(--fg)" />
            <rect x="52" y="145" width="36" height="4" rx="2" fill="var(--muted)" />
          </svg>
        </div>

        {/* Right Equalizer Bars */}
        <div className="hidden sm:flex items-center gap-1.5 h-24" aria-hidden="true">
          {sideLevels.map((val, idx) => {
            const peak = liveAudio && val > 0.6;
            return (
              <span
                key={`r_${idx}`}
                className={`w-1.5 rounded-full ${liveAudio ? '' : 'mic-eq-fallback'}`}
                style={{
                  height: liveAudio ? `${Math.max(16, Math.round(val * 100))}%` : undefined,
                  minHeight: '8px',
                  background: peak ? 'var(--primary)' : 'var(--fg)',
                  opacity: liveAudio ? (peak ? 1 : 0.32 + val * 0.58) : undefined,
                  transition: liveAudio ? 'height 70ms linear, background-color 120ms ease' : undefined,
                  animationDelay: liveAudio ? undefined : `${idx * 0.08}s`,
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
