import { useCallback, useEffect, useRef, useState } from 'react';
import { HOLD_CONFIRM_MS } from '../config';
import { soundEngine } from '../lib/sound';

interface HoldConfirmButtonProps {
  hasSentEmail: boolean;
  onConfirm: () => void;
}

export function HoldConfirmButton({ hasSentEmail, onConfirm }: HoldConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const swellRef = useRef<{ stop: () => void } | null>(null);
  const activeRef = useRef(false);

  const cancelHold = useCallback(() => {
    activeRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (swellRef.current) {
      swellRef.current.stop();
      swellRef.current = null;
    }
    setHolding(false);
    setProgressPct(0);
  }, []);

  useEffect(() => cancelHold, [cancelHold]);

  const beginHold = useCallback(() => {
    if (hasSentEmail || activeRef.current) return;
    activeRef.current = true;
    setHolding(true);
    setProgressPct(0);
    startTimeRef.current = performance.now();
    swellRef.current = soundEngine.startHoldSwell(HOLD_CONFIRM_MS);

    const tick = (now: number) => {
      if (!activeRef.current) return;
      const pct = Math.min(100, ((now - startTimeRef.current) / HOLD_CONFIRM_MS) * 100);
      setProgressPct(pct);

      if (pct >= 100) {
        activeRef.current = false;
        rafRef.current = null;
        if (swellRef.current) {
          swellRef.current.stop();
          swellRef.current = null;
        }
        setHolding(false);
        setProgressPct(100);
        soundEngine.playEjectionConfirmed();
        onConfirm();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [hasSentEmail, onConfirm]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) {
        beginHold();
      }
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      cancelHold();
    }
  };

  const label = hasSentEmail
    ? '✓ DEPARTURE LOGGED'
    : holding
      ? 'HOLDING... KEEP GOING'
      : 'HOLD 1.5s · I ACTUALLY SENT IT';

  return (
    <div className="pt-1">
      <button
        id="hold-sent-btn"
        type="button"
        disabled={hasSentEmail}
        onPointerDown={(e) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          beginHold();
        }}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={cancelHold}
        className={`relative w-full overflow-hidden py-3 px-4 border font-ed-mono text-xs font-bold tracking-wider uppercase select-none transition ${
          hasSentEmail ? 'cursor-default opacity-90' : 'cursor-pointer'
        }`}
        style={{
          backgroundColor: hasSentEmail ? 'rgba(52, 211, 153, 0.14)' : 'var(--cp-counter-bg)',
          borderColor: 'var(--cp-green)',
          color: 'var(--cp-green)',
          borderRadius: 'var(--cp-radius)',
          touchAction: 'none',
        }}
        aria-label={
          hasSentEmail
            ? 'Departure already logged on this device'
            : 'Hold for 1.5 seconds to confirm you actually sent the resignation email'
        }
      >
        <div
          id="hold-progress"
          className="absolute inset-y-0 left-0 pointer-events-none"
          style={{
            width: `${hasSentEmail ? 100 : progressPct}%`,
            backgroundColor: hasSentEmail
              ? 'rgba(52, 211, 153, 0.16)'
              : 'rgba(52, 211, 153, 0.3)',
          }}
        />
        <span id="hold-label" className="relative z-10">
          {label}
        </span>
      </button>
    </div>
  );
}
