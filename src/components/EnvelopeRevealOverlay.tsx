import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { renderLetter } from '../data/templates';
import { isChineseLocale } from '../i18n';
import { useI18n } from '../i18n/context';
import {
  ENVELOPE_TIMINGS,
  type EnvelopeOrigin,
  type EnvelopePhase,
  computeEnvelopeLaunchOffset,
  getLetterPreviewExcerpt,
} from '../lib/envelopeSequence';
import { soundEngine } from '../lib/sound';
import type { CulpritId, SpiceLevel } from '../types/protocol';

interface EnvelopeRevealOverlayProps {
  open: boolean;
  origin: EnvelopeOrigin | null;
  culprit: CulpritId | null;
  spice: SpiceLevel;
  bossName: string;
  yourName: string;
  lastDay: string;
  culpritLabel: string | null;
  onHandoffStart: () => void;
  onComplete: () => void;
  onSkip: () => void;
}

export function EnvelopeRevealOverlay({
  open,
  origin,
  culprit,
  spice,
  bossName,
  yourName,
  lastDay,
  culpritLabel,
  onHandoffStart,
  onComplete,
  onSkip,
}: EnvelopeRevealOverlayProps) {
  const { locale, t } = useI18n();
  const letter = useMemo(
    () =>
      renderLetter({
        culprit,
        spice,
        bossName,
        yourName,
        lastDay,
        locale,
      }),
    [culprit, spice, bossName, yourName, lastDay, locale],
  );
  const [phase, setPhase] = useState<EnvelopePhase>('bursting');
  const [flapBehindLetter, setFlapBehindLetter] = useState(false);
  const [canBackdropSkip, setCanBackdropSkip] = useState(false);

  const onHandoffRef = useRef(onHandoffStart);
  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);

  useEffect(() => {
    onHandoffRef.current = onHandoffStart;
    onCompleteRef.current = onComplete;
    onSkipRef.current = onSkip;
  }, [onHandoffStart, onComplete, onSkip]);

  // Compute launch vector from #button-socket to viewport center when opening
  const launchOffset = useMemo(() => {
    if (!open || typeof window === 'undefined') {
      return { dx: 0, dy: 120 };
    }
    return computeEnvelopeLaunchOffset(origin, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
  }, [open, origin]);

  const excerpt = useMemo(
    () => getLetterPreviewExcerpt(letter.body, isChineseLocale(locale) ? 95 : 155),
    [letter.body, locale],
  );

  // Orchestrate the 5-stage 40x envelope choreography
  useEffect(() => {
    if (!open) return;

    setPhase('bursting');
    setFlapBehindLetter(false);
    setCanBackdropSkip(false);

    const timers: number[] = [];

    timers.push(
      window.setTimeout(() => {
        setPhase('flying');
      }, ENVELOPE_TIMINGS.flyAtMs),
    );

    timers.push(
      window.setTimeout(() => {
        setPhase('opening');
        soundEngine.playEnvelopeOpen();
      }, ENVELOPE_TIMINGS.openAtMs),
    );

    // Drop flap behind letter sheet mid-flip as it crosses 90 degrees
    timers.push(
      window.setTimeout(() => {
        setFlapBehindLetter(true);
      }, ENVELOPE_TIMINGS.openAtMs + 220),
    );

    // Enable backdrop-click skip only after rapid-mash grace window
    timers.push(
      window.setTimeout(() => {
        setCanBackdropSkip(true);
      }, ENVELOPE_TIMINGS.skipGraceMs),
    );

    timers.push(
      window.setTimeout(() => {
        setPhase('emerging');
        soundEngine.playLetterEmerge();
      }, ENVELOPE_TIMINGS.emergeAtMs),
    );

    timers.push(
      window.setTimeout(() => {
        setPhase('handoff');
        onHandoffRef.current();
      }, ENVELOPE_TIMINGS.handoffAtMs),
    );

    timers.push(
      window.setTimeout(() => {
        onCompleteRef.current();
      }, ENVELOPE_TIMINGS.completeAtMs),
    );

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [open]);

  // Allow Escape to jump cleanly straight into ResignationDrawer
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkipRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  if (!open) return null;

  const isVisibleEnvelope = phase !== 'bursting';
  const isFlapOpen = phase === 'opening' || phase === 'emerging' || phase === 'handoff';
  const isEmerging = phase === 'emerging';
  const isHandoff = phase === 'handoff';
  const scrimVisible = phase === 'flying' || phase === 'opening' || phase === 'emerging';

  const flyVars = {
    '--env-start-x': `${launchOffset.dx}px`,
    '--env-start-y': `${launchOffset.dy}px`,
  } as CSSProperties;

  const stageShiftStyle: CSSProperties = isHandoff
    ? { transform: 'translate3d(0, 74px, 0) scale(0.95)', opacity: 0 }
    : isEmerging
      ? { transform: 'translate3d(0, 58px, 0) scale(0.96)', opacity: 1 }
      : { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 };

  const letterTransformStyle: CSSProperties = isHandoff
    ? { transform: 'translate3d(0, -68%, 0) scale(1.1)', opacity: 0 }
    : isEmerging
      ? { transform: 'translate3d(0, -56%, 0) scale(1.05)', opacity: 1 }
      : isFlapOpen
        ? { transform: 'translate3d(0, 6%, 0) scale(0.96)', opacity: 1 }
        : { transform: 'translate3d(0, 14%, 0) scale(0.92)', opacity: 0 };

  return (
    <div
      id="envelope-reveal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t.envelope.dialogAria}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-4 select-none ${
        isHandoff ? 'pointer-events-none' : ''
      }`}
      onClick={(e) => {
        if (canBackdropSkip && e.target === e.currentTarget) {
          onSkip();
        }
      }}
    >
      {/* Dimmed Scrim (transparent during initial 140ms button break-apart so shatter stays unobstructed) */}
      <div
        aria-hidden="true"
        className="envelope-scrim pointer-events-none absolute inset-0"
        style={{
          backgroundColor: 'rgba(8, 12, 15, 0.76)',
          backdropFilter: scrimVisible ? 'blur(2.5px)' : 'none',
          WebkitBackdropFilter: scrimVisible ? 'blur(2.5px)' : 'none',
          opacity: scrimVisible ? 1 : 0,
        }}
      />

      {/* Flying & Opening Stationery Stage */}
      {isVisibleEnvelope && (
        <div
          className="envelope-stage-shift relative z-10 w-[min(344px,calc(100vw-2.25rem))]"
          style={stageShiftStyle}
        >
          <div className="envelope-fly-in relative w-full h-[220px]" style={flyVars}>
            {/* LAYER 1 (z-0): Envelope Back Wall & Security Lining */}
            <div
              className="absolute inset-0 z-0 rounded-xl overflow-hidden border"
              style={{
                backgroundColor: '#e6d9c2',
                borderColor: '#b9a688',
                boxShadow:
                  '0 28px 64px -12px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.14) inset',
              }}
            >
              {/* Subtle executive diagonal security-lining pattern inside envelope */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[62%] opacity-25"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(135deg, #6b5a42 0px, #6b5a42 1.5px, transparent 1.5px, transparent 8px)',
                }}
              />
            </div>

            {/* LAYER 2 (z-10 once open, z-30 when sealed): 3D Hinged Top Flap */}
            <div
              className={`envelope-flap-scene pointer-events-none absolute inset-x-0 top-0 h-[58%] ${
                flapBehindLetter ? 'z-10' : 'z-30'
              }`}
            >
              <div
                className={`envelope-flap-3d relative w-full h-full ${isFlapOpen ? 'is-open' : ''}`}
              >
                {/* Outer Flap Face */}
                <svg
                  viewBox="0 0 344 128"
                  preserveAspectRatio="none"
                  className="envelope-flap-face absolute inset-0 w-full h-full drop-shadow-[0_6px_8px_rgba(32,22,12,0.18)]"
                >
                  <path
                    d="M2 0 L342 0 L172 124 Z"
                    fill="#f7f0e2"
                    stroke="#c2b093"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  {/* Subtle top-edge highlight */}
                  <line x1="6" y1="2" x2="338" y2="2" stroke="#ffffff" strokeOpacity="0.65" />
                </svg>

                {/* Inner Flap Face (visible once rotated open past 90deg) */}
                <svg
                  viewBox="0 0 344 128"
                  preserveAspectRatio="none"
                  className="envelope-flap-face envelope-flap-face-back absolute inset-0 w-full h-full"
                >
                  <path
                    d="M2 0 L342 0 L172 124 Z"
                    fill="#dfd1b8"
                    stroke="#b9a688"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* LAYER 3 (z-20): Live Level 4 Resignation Letter Sheet Emerging from Pocket */}
            <div
              id="envelope-letter-preview"
              className="envelope-letter-sheet absolute inset-x-3 bottom-3 z-20 rounded-lg border bg-[#fbfaf7] text-[#18181b] overflow-hidden"
              style={{
                borderColor: '#d4cdc0',
                boxShadow: isEmerging
                  ? '0 22px 48px -10px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 59, 31, 0.22)'
                  : '0 6px 14px rgba(0, 0, 0, 0.22)',
                ...letterTransformStyle,
              }}
            >
              {/* Crisp Vermilion Top Bar */}
              <div
                className="px-3 py-1.5 border-b flex items-center justify-between gap-2"
                style={{
                  backgroundColor: '#181a1d',
                  borderColor: '#2a2d32',
                }}
              >
                <span className="font-ed-mono text-[10px] font-bold tracking-wider uppercase text-[#ff563a]">
                  {t.envelope.topBarBadge}
                </span>
                <span className="font-ed-mono text-[9px] tracking-wider uppercase text-zinc-400">
                  {t.envelope.topBarSub}
                </span>
              </div>

              <div className="px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-baseline gap-1.5 text-[11px] text-zinc-500 border-b border-zinc-200 pb-1.5">
                  <span className="font-ed-mono uppercase text-[9px] shrink-0">
                    {t.envelope.toPrefix}
                  </span>
                  <span className="font-semibold text-zinc-800 truncate">{letter.bossName}</span>
                  {culpritLabel && (
                    <span className="ml-auto font-ed-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-50 shrink-0">
                      {culpritLabel}
                    </span>
                  )}
                </div>

                <div className="font-ed-display font-bold text-[13px] leading-snug text-zinc-900">
                  {letter.subject}
                </div>

                <p className="text-[11px] leading-relaxed text-zinc-700 whitespace-pre-line m-0 line-clamp-4">
                  {excerpt}
                </p>
              </div>
            </div>

            {/* LAYER 4 (z-[25]): V-Shaped Stationery Front Pocket */}
            <div className="pointer-events-none absolute inset-0 z-[25] rounded-xl overflow-hidden">
              <svg
                viewBox="0 0 344 220"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full"
              >
                {/* Left side fold */}
                <path d="M0 0 L166 112 L0 220 Z" fill="#efe4d0" stroke="#cbb99b" strokeWidth="1" />
                {/* Right side fold */}
                <path
                  d="M344 0 L178 112 L344 220 Z"
                  fill="#ebdfc8"
                  stroke="#cbb99b"
                  strokeWidth="1"
                />
                {/* Bottom pocket gusset */}
                <path
                  d="M0 220 L150 105 Q172 92 194 105 L344 220 Z"
                  fill="#f5ede0"
                  stroke="#c5b294"
                  strokeWidth="1.2"
                />
              </svg>

              {/* Editorial Stamp & Addressee on Front Pocket */}
              <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-ed-mono text-[9px] tracking-[0.14em] uppercase text-[#7a6850]">
                    {t.envelope.deliverImmediately}
                  </div>
                  <div className="font-ed-display font-bold text-xs text-[#2b2117] truncate">
                    {t.envelope.toPrefix} {letter.bossName}
                  </div>
                </div>
                <span
                  className="shrink-0 font-ed-mono text-[9px] font-black tracking-[0.14em] uppercase px-1.5 py-0.5 rounded-sm border-[1.5px] -rotate-3"
                  style={{
                    color: '#c8230c',
                    borderColor: 'rgba(200, 35, 12, 0.72)',
                    backgroundColor: 'rgba(255, 59, 31, 0.08)',
                  }}
                >
                  {t.envelope.stampResignation}
                </span>
              </div>
            </div>

            {/* LAYER 5 (z-40): Vermilion 40x Wax Seal */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[54%] z-40"
            >
              {isFlapOpen && (
                <div
                  className="wax-seal-ring absolute w-12 h-12 rounded-full border-2"
                  style={{ borderColor: '#ff4526' }}
                />
              )}
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center font-ed-mono text-xs font-black tracking-wider text-[#fff5ef] border-2 ${
                  isFlapOpen ? 'wax-seal-pop' : '-translate-x-1/2 -translate-y-1/2'
                }`}
                style={{
                  background: 'radial-gradient(circle at 35% 30%, #ff5436 0%, #c8230c 72%, #8e1506 100%)',
                  borderColor: '#f59886',
                  boxShadow:
                    '0 6px 14px rgba(100, 14, 4, 0.55), inset 0 2px 3px rgba(255, 255, 255, 0.35)',
                }}
              >
                40×
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Status Caption & Skip Escape Hatch */}
      {isVisibleEnvelope && !isHandoff && (
        <div className="relative z-10 mt-10 flex items-center gap-3">
          <span className="font-ed-mono text-[11px] tracking-[0.14em] uppercase text-zinc-300/90">
            {isEmerging ? t.envelope.statusUnsealing : t.envelope.statusEjecting}
          </span>
          <button
            id="envelope-skip-btn"
            type="button"
            onClick={onSkip}
            className="font-ed-mono text-[11px] font-semibold px-2.5 py-1 rounded-md border cursor-pointer transition hover:brightness-125"
            style={{
              backgroundColor: 'rgba(24, 26, 29, 0.85)',
              borderColor: 'rgba(255, 255, 255, 0.2)',
              color: '#f4f4f5',
            }}
          >
            {t.envelope.skipBtn}
          </button>
        </div>
      )}
    </div>
  );
}
