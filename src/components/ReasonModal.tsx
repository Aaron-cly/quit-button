import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { getCulpritLabel, getCulprits } from '../data/culprits';
import { useI18n } from '../i18n/context';
import { REASON_MODAL_HITS } from '../lib/officeIntervention';
import type { CulpritId } from '../types/protocol';

/** Prevents rapid button-mashing taps/keys from clicking straight through the new popup */
const MIN_ARM_DELAY_MS = 800;
const QUIET_AFTER_TAP_MS = 600;
const MAX_ARM_DELAY_MS = 2200;
const SELECT_CLOSE_DELAY_MS = 220;

interface ReasonModalProps {
  open: boolean;
  selectedCulprit: CulpritId | null;
  onSelectCulprit: (culprit: CulpritId | null) => void;
  onClose: () => void;
}

export function ReasonModal({
  open,
  selectedCulprit,
  onSelectCulprit,
  onClose,
}: ReasonModalProps) {
  const { locale, t } = useI18n();
  const [armed, setArmed] = useState(false);
  const [guardDurationMs, setGuardDurationMs] = useState(MIN_ARM_DELAY_MS);
  const [guardBumpSeq, setGuardBumpSeq] = useState(0);

  const modalRef = useRef<HTMLDivElement>(null);
  const armedRef = useRef(false);
  const openedAtRef = useRef(0);
  const armTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const closingRef = useRef(false);

  const clearArmTimer = useCallback(() => {
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = null;
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleArm = useCallback(
    (desiredDelayMs: number) => {
      clearArmTimer();
      const elapsed = Date.now() - openedAtRef.current;
      const maxRemaining = Math.max(0, MAX_ARM_DELAY_MS - elapsed);
      const nextDelay = Math.min(desiredDelayMs, maxRemaining);

      if (nextDelay <= 0) {
        armedRef.current = true;
        setArmed(true);
        return;
      }

      setGuardDurationMs(nextDelay);
      armTimerRef.current = window.setTimeout(() => {
        armTimerRef.current = null;
        armedRef.current = true;
        setArmed(true);
      }, nextDelay);
    },
    [clearArmTimer],
  );

  const registerStrayInput = useCallback(() => {
    if (armedRef.current) return;
    const elapsed = Date.now() - openedAtRef.current;
    const remainingToMin = Math.max(0, MIN_ARM_DELAY_MS - elapsed);
    const nextDelay = Math.max(remainingToMin, QUIET_AFTER_TAP_MS);
    setGuardBumpSeq((seq) => seq + 1);
    scheduleArm(nextDelay);
  }, [scheduleArm]);

  const handleClose = useCallback(() => {
    clearArmTimer();
    clearCloseTimer();
    closingRef.current = false;
    onClose();
  }, [clearArmTimer, clearCloseTimer, onClose]);

  const handleDismiss = useCallback(() => {
    if (!armedRef.current || closingRef.current) return;
    handleClose();
  }, [handleClose]);

  useEffect(() => {
    if (!open) {
      clearArmTimer();
      clearCloseTimer();
      armedRef.current = false;
      closingRef.current = false;
      setArmed(false);
      setGuardBumpSeq(0);
      return;
    }

    openedAtRef.current = Date.now();
    armedRef.current = false;
    closingRef.current = false;
    setArmed(false);
    setGuardBumpSeq(0);
    scheduleArm(MIN_ARM_DELAY_MS);
    modalRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!armedRef.current) {
          registerStrayInput();
          return;
        }
        handleClose();
        return;
      }

      if (!armedRef.current && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        registerStrayInput();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      clearArmTimer();
      clearCloseTimer();
    };
  }, [open, handleClose, registerStrayInput, scheduleArm, clearArmTimer, clearCloseTimer]);

  if (!open) return null;

  const culprits = getCulprits(locale);
  const activeLabel = getCulpritLabel(selectedCulprit, locale);

  const handlePickReason = (id: Exclude<CulpritId, 'general'>) => {
    if (!armedRef.current || closingRef.current) return;
    closingRef.current = true;
    onSelectCulprit(id);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      handleClose();
      return;
    }

    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      closingRef.current = false;
      onClose();
    }, SELECT_CLOSE_DELAY_MS);
  };

  const guardBarStyle = {
    backgroundColor: 'var(--accent)',
    '--guard-dur': `${guardDurationMs}ms`,
  } as CSSProperties;

  return (
    <div
      id="reason-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reason-modal-title"
      aria-busy={!armed}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 backdrop-blur-xs touch-manipulation"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
      onPointerDownCapture={() => {
        if (!armedRef.current) {
          registerStrayInput();
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
      }}
    >
      <div
        ref={modalRef}
        id="reason-modal"
        tabIndex={-1}
        className="checkin-modal-enter relative w-full max-w-md max-h-full overflow-x-hidden overflow-y-auto rounded-2xl border p-4 sm:p-6 shadow-2xl my-auto focus:outline-none"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--rule)',
          color: 'var(--ink)',
          boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.78)',
        }}
      >
        {/* Subtle arming progress bar along the top edge while stray mash taps are blocked */}
        {!armed && (
          <div
            key={`bar-${guardBumpSeq}`}
            aria-hidden="true"
            className="reason-guard-bar pointer-events-none absolute inset-x-0 top-0 h-[3px]"
            style={guardBarStyle}
          />
        )}

        {/* Brief border flash when a stray mash tap is caught during the guard window */}
        {guardBumpSeq > 0 && !armed && (
          <div
            key={`flash-${guardBumpSeq}`}
            aria-hidden="true"
            className="reason-guard-flash pointer-events-none absolute inset-0 rounded-2xl border-2"
            style={{ borderColor: 'var(--accent)' }}
          />
        )}

        {/* Top Eyebrow + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0 dot-pulse"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            />
            <span
              className="font-ed-mono text-[11px] font-bold tracking-widest uppercase truncate"
              style={{ color: 'var(--accent)' }}
            >
              {t.reasonModal.eyebrow(REASON_MODAL_HITS)}
            </span>
          </div>
          <button
            id="reason-close-x"
            type="button"
            aria-disabled={!armed}
            onClick={handleDismiss}
            aria-label={t.reasonModal.closeAria}
            className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center text-base leading-none transition ${
              armed
                ? 'cursor-pointer opacity-100 hover:opacity-80 active:scale-95'
                : 'cursor-default opacity-50'
            }`}
            style={{
              backgroundColor: 'var(--card2)',
              borderColor: 'var(--rule)',
              color: 'var(--ink2)',
            }}
          >
            ×
          </button>
        </div>

        {/* Deadpan Headline & Subcopy */}
        <h2
          id="reason-modal-title"
          className="font-ed-display font-bold text-2xl sm:text-[26px] leading-tight tracking-tight mt-2.5 mb-1.5"
          style={{ color: 'var(--ink)' }}
        >
          {t.reasonModal.headline}
        </h2>
        <p className="text-sm leading-relaxed m-0" style={{ color: 'var(--ink2)' }}>
          {t.reasonModal.subcopy}
        </p>

        {/* Selection Readout */}
        <div className="mt-4 mb-2 flex items-center justify-between gap-2 font-ed-mono text-[11px]">
          <span
            className="uppercase tracking-wider font-semibold"
            style={{ color: 'var(--ink3)' }}
          >
            {t.reasonModal.readoutLabel}
          </span>
          <span
            id="reason-modal-readout"
            className="truncate text-right"
            style={{ color: activeLabel ? 'var(--stamp)' : 'var(--ink3)' }}
          >
            {activeLabel ?? t.culprits.noneSelected}
          </span>
        </div>

        {/* Thumb-Friendly 2x4 Reason Grid (selecting auto-closes back to the desk) */}
        <div
          id="reason-modal-grid"
          role="group"
          aria-label={t.reasonModal.gridAria}
          className={`grid grid-cols-2 gap-2 transition-opacity duration-150 ${
            armed ? 'opacity-100' : 'opacity-65'
          }`}
        >
          {culprits.map((item) => {
            const active = selectedCulprit === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                aria-disabled={!armed}
                onClick={() => handlePickReason(item.id)}
                className={`min-h-[46px] px-2.5 sm:px-3 py-2.5 rounded-xl border text-xs sm:text-[13px] leading-snug text-center transition ${
                  armed
                    ? 'cursor-pointer active:scale-[0.98]'
                    : 'cursor-default'
                }`}
                style={{
                  backgroundColor: active ? 'var(--hw-chip-active-bg)' : 'var(--card2)',
                  borderColor: active ? 'var(--hw-chip-active-bg)' : 'var(--rule)',
                  color: active ? 'var(--hw-chip-active-ink)' : 'var(--ink2)',
                  fontWeight: active ? 600 : 500,
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Quiet Dismiss Escape Hatch */}
        <div className="mt-4">
          <button
            id="reason-dismiss-btn"
            type="button"
            aria-disabled={!armed}
            onClick={handleDismiss}
            className={`w-full min-h-[44px] font-ed-mono text-xs font-semibold py-2.5 px-4 rounded-xl border transition ${
              armed
                ? 'cursor-pointer opacity-100 hover:opacity-90 active:scale-[0.98]'
                : 'cursor-default opacity-50'
            }`}
            style={{
              backgroundColor: 'var(--card2)',
              borderColor: 'var(--rule)',
              color: 'var(--ink2)',
            }}
          >
            {selectedCulprit ? t.reasonModal.keepSlamming : t.reasonModal.skipForNow}
          </button>
        </div>
      </div>
    </div>
  );
}
