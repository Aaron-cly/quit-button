import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import { COUNTER_OFFER_HITS } from '../lib/officeIntervention';
import { soundEngine } from '../lib/sound';

/** Prevents rapid 100x mashing from accidentally accepting pizza or dismissing */
const MIN_ARM_DELAY_MS = 750;
const QUIET_AFTER_TAP_MS = 500;
const MAX_ARM_DELAY_MS = 2000;
const REJECT_STAMP_DELAY_MS = 380;

interface CounterOfferModalProps {
  open: boolean;
  onDecline: () => void;
  onAcceptPizza: () => void;
}

export function CounterOfferModal({
  open,
  onDecline,
  onAcceptPizza,
}: CounterOfferModalProps) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  const [guardDurationMs, setGuardDurationMs] = useState(MIN_ARM_DELAY_MS);
  const [guardBumpSeq, setGuardBumpSeq] = useState(0);
  const [rejectedStamp, setRejectedStamp] = useState(false);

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

  const handleImmediateDismiss = useCallback(() => {
    clearArmTimer();
    clearCloseTimer();
    closingRef.current = false;
    setRejectedStamp(false);
    onDecline();
  }, [clearArmTimer, clearCloseTimer, onDecline]);

  useEffect(() => {
    if (!open) {
      clearArmTimer();
      clearCloseTimer();
      armedRef.current = false;
      closingRef.current = false;
      setArmed(false);
      setGuardBumpSeq(0);
      setRejectedStamp(false);
      return;
    }

    openedAtRef.current = Date.now();
    armedRef.current = false;
    closingRef.current = false;
    setArmed(false);
    setGuardBumpSeq(0);
    setRejectedStamp(false);
    scheduleArm(MIN_ARM_DELAY_MS);
    modalRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!armedRef.current) {
          registerStrayInput();
          return;
        }
        if (!closingRef.current) {
          handleImmediateDismiss();
        }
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
  }, [open, handleImmediateDismiss, registerStrayInput, scheduleArm, clearArmTimer, clearCloseTimer]);

  if (!open) return null;

  const handleDeclineClick = () => {
    if (!armedRef.current || closingRef.current) return;
    closingRef.current = true;
    soundEngine.playCounterOfferDeclined();
    setRejectedStamp(true);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      handleImmediateDismiss();
      return;
    }

    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      closingRef.current = false;
      setRejectedStamp(false);
      onDecline();
    }, REJECT_STAMP_DELAY_MS);
  };

  const handleAcceptClick = () => {
    if (!armedRef.current || closingRef.current) return;
    closingRef.current = true;
    clearArmTimer();
    clearCloseTimer();
    soundEngine.playPizzaAccepted();
    onAcceptPizza();
  };

  const guardBarStyle = {
    backgroundColor: 'var(--warn)',
    '--guard-dur': `${guardDurationMs}ms`,
  } as CSSProperties;

  return (
    <div
      id="counter-offer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="counter-offer-title"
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
        id="counter-offer-modal"
        tabIndex={-1}
        className="checkin-modal-enter relative w-full max-w-md max-h-full overflow-x-hidden overflow-y-auto rounded-2xl border p-4 sm:p-6 shadow-2xl my-auto focus:outline-none"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--rule)',
          color: 'var(--ink)',
          boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.78)',
        }}
      >
        {/* Top guard bar while stray rapid taps are absorbed */}
        {!armed && (
          <div
            key={`bar-${guardBumpSeq}`}
            aria-hidden="true"
            className="reason-guard-bar pointer-events-none absolute inset-x-0 top-0 h-[3px]"
            style={guardBarStyle}
          />
        )}

        {guardBumpSeq > 0 && !armed && (
          <div
            key={`flash-${guardBumpSeq}`}
            aria-hidden="true"
            className="reason-guard-flash pointer-events-none absolute inset-0 rounded-2xl border-2"
            style={{ borderColor: 'var(--warn)' }}
          />
        )}

        {/* Top Eyebrow + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full shrink-0 dot-pulse"
              style={{ backgroundColor: 'var(--warn)' }}
              aria-hidden="true"
            />
            <span
              className="font-ed-mono text-[11px] font-bold tracking-widest uppercase truncate"
              style={{ color: 'var(--warn)' }}
            >
              {t.counterOffer.eyebrow(COUNTER_OFFER_HITS)}
            </span>
          </div>
          <button
            id="counter-offer-close-x"
            type="button"
            aria-disabled={!armed}
            onClick={() => {
              if (armedRef.current && !closingRef.current) handleImmediateDismiss();
            }}
            aria-label={t.counterOffer.closeAria}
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
          id="counter-offer-title"
          className="font-ed-display font-bold text-2xl sm:text-[26px] leading-tight tracking-tight mt-2.5 mb-1.5"
          style={{ color: 'var(--ink)' }}
        >
          {t.counterOffer.headline}
        </h2>
        <p className="text-sm leading-relaxed m-0" style={{ color: 'var(--ink2)' }}>
          {t.counterOffer.subcopy}
        </p>

        {/* Corporate Retention Memo Card */}
        <div
          className="relative mt-4 rounded-xl border border-dashed p-3.5 sm:p-4 space-y-2.5 overflow-hidden"
          style={{
            backgroundColor: 'var(--card2)',
            borderColor: 'var(--rule)',
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--rule2)' }}>
            <span
              className="font-ed-mono text-[10px] font-bold tracking-[0.12em] uppercase"
              style={{ color: 'var(--ink3)' }}
            >
              {t.counterOffer.memoBadge}
            </span>
            <span className="font-ed-mono text-[10px]" style={{ color: 'var(--warn)' }}>
              4:58 PM
            </span>
          </div>

          <dl className="m-0 space-y-2 text-xs sm:text-[13px]">
            <div className="flex flex-col gap-0.5">
              <dt className="font-ed-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--ink3)' }}>
                {t.counterOffer.perkRaiseLabel}
              </dt>
              <dd className="m-0 font-medium leading-snug" style={{ color: 'var(--ink)' }}>
                {t.counterOffer.perkRaiseValue}
              </dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="font-ed-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--ink3)' }}>
                {t.counterOffer.perkPizzaLabel}
              </dt>
              <dd className="m-0 font-medium leading-snug" style={{ color: 'var(--ink)' }}>
                {t.counterOffer.perkPizzaValue}
              </dd>
            </div>

            <div className="flex flex-col gap-0.5">
              <dt className="font-ed-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--ink3)' }}>
                {t.counterOffer.perkTitleLabel}
              </dt>
              <dd className="m-0 font-medium leading-snug" style={{ color: 'var(--ink)' }}>
                {t.counterOffer.perkTitleValue}
              </dd>
            </div>
          </dl>

          {/* Vermilion rubber-stamp overlay on Decline */}
          {rejectedStamp && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35"
            >
              <span
                className="offer-rejected-stamp font-ed-mono text-sm sm:text-base font-black tracking-[0.16em] uppercase px-3 py-1.5 rounded-md border-2"
                style={{
                  color: 'var(--accent)',
                  borderColor: 'var(--accent)',
                  backgroundColor: 'rgba(13, 19, 22, 0.88)',
                }}
              >
                {t.counterOffer.memoStampRejected}
              </span>
            </div>
          )}
        </div>

        {/* Thumb-Friendly Actions */}
        <div
          className={`mt-4 flex flex-col gap-2 transition-opacity duration-150 ${
            armed ? 'opacity-100' : 'opacity-65'
          }`}
        >
          <button
            id="counter-offer-decline-btn"
            type="button"
            aria-disabled={!armed}
            onClick={handleDeclineClick}
            className={`w-full min-h-[46px] font-ed-mono text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl text-white transition ${
              armed ? 'cursor-pointer hover:brightness-110 active:scale-[0.98]' : 'cursor-default'
            }`}
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {t.counterOffer.declineBtn}
          </button>

          <button
            id="counter-offer-accept-btn"
            type="button"
            aria-disabled={!armed}
            onClick={handleAcceptClick}
            className={`w-full min-h-[44px] font-ed-mono text-xs font-semibold py-2.5 px-4 rounded-xl border transition ${
              armed ? 'cursor-pointer hover:opacity-90 active:scale-[0.98]' : 'cursor-default'
            }`}
            style={{
              backgroundColor: 'var(--card2)',
              borderColor: 'var(--rule)',
              color: 'var(--ink2)',
            }}
          >
            {t.counterOffer.acceptPizzaBtn}
          </button>
        </div>

        <p
          className="font-ed-mono text-[10px] text-center mt-3 mb-0"
          style={{ color: 'var(--ink3)' }}
        >
          {t.counterOffer.footnote}
        </p>
      </div>
    </div>
  );
}
