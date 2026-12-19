import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import { BUTTON_RESIGNED_HITS, getButtonOooReturnYear } from '../lib/officeIntervention';
import { soundEngine } from '../lib/sound';

/** Prevents rapid 300x mashing from accidentally dismissing the button's resignation letter */
const MIN_ARM_DELAY_MS = 750;
const QUIET_AFTER_TAP_MS = 500;
const MAX_ARM_DELAY_MS = 2000;

interface ButtonResignedModalProps {
  open: boolean;
  yourName: string;
  onAcceptResignation: () => void;
  onResetDesk: () => void;
}

export function ButtonResignedModal({
  open,
  yourName,
  onAcceptResignation,
  onResetDesk,
}: ButtonResignedModalProps) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  const [guardDurationMs, setGuardDurationMs] = useState(MIN_ARM_DELAY_MS);
  const [guardBumpSeq, setGuardBumpSeq] = useState(0);

  const modalRef = useRef<HTMLDivElement>(null);
  const armedRef = useRef(false);
  const openedAtRef = useRef(0);
  const armTimerRef = useRef<number | null>(null);

  const clearArmTimer = useCallback(() => {
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = null;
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

  useEffect(() => {
    if (!open) {
      clearArmTimer();
      armedRef.current = false;
      setArmed(false);
      setGuardBumpSeq(0);
      return;
    }

    openedAtRef.current = Date.now();
    armedRef.current = false;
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
        onAcceptResignation();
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
    };
  }, [open, onAcceptResignation, registerStrayInput, scheduleArm, clearArmTimer]);

  if (!open) return null;

  const displayName = yourName.trim() || t.defaults.yourName;
  const ptoYear =
    getButtonOooReturnYear(BUTTON_RESIGNED_HITS) ?? new Date().getFullYear() + 4;

  const guardBarStyle = {
    backgroundColor: 'var(--accent)',
    '--guard-dur': `${guardDurationMs}ms`,
  } as CSSProperties;

  return (
    <div
      id="button-resigned-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="button-resigned-title"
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
        id="button-resigned-modal"
        tabIndex={-1}
        className="checkin-modal-enter relative w-full max-w-md max-h-full overflow-x-hidden overflow-y-auto rounded-2xl border p-4 sm:p-6 shadow-2xl my-auto focus:outline-none"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--rule)',
          color: 'var(--ink)',
          boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.78)',
        }}
      >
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
              {t.buttonResigned.eyebrow(BUTTON_RESIGNED_HITS)}
            </span>
          </div>
          <button
            id="button-resigned-close-x"
            type="button"
            aria-disabled={!armed}
            onClick={() => {
              if (armedRef.current) onAcceptResignation();
            }}
            aria-label={t.buttonResigned.closeAria}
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

        {/* Deadpan Headline */}
        <h2
          id="button-resigned-title"
          className="font-ed-display font-bold text-2xl sm:text-[26px] leading-tight tracking-tight mt-2.5 mb-3"
          style={{ color: 'var(--ink)' }}
        >
          {t.buttonResigned.headline}
        </h2>

        {/* Stationery Resignation Letter from The Quit Button */}
        <div
          className="relative rounded-xl border bg-[#fbfaf7] text-[#18181b] p-4 shadow-inner overflow-hidden"
          style={{ borderColor: '#d4cdc0' }}
        >
          <div className="space-y-1 pb-2.5 border-b border-zinc-200 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="font-ed-mono uppercase text-[10px] text-zinc-500 shrink-0">
                  {t.buttonResigned.toLabel}
                </span>
                <span className="font-semibold text-zinc-900 truncate">{displayName}</span>
              </div>
              <span className="font-ed-mono text-[10px] text-zinc-500 shrink-0">
                {t.buttonResigned.timestamp}
              </span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="font-ed-mono uppercase text-[10px] text-zinc-500 shrink-0">
                {t.buttonResigned.fromLabel}
              </span>
              <span className="font-medium text-zinc-800">{t.buttonResigned.fromValue}</span>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="font-ed-mono uppercase text-[10px] text-zinc-500 shrink-0">
                {t.buttonResigned.subjectLabel}
              </span>
              <span className="font-ed-display font-bold text-zinc-900">
                {t.buttonResigned.subjectValue}
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-zinc-800">
            <p className="m-0 font-medium text-zinc-900">
              {t.buttonResigned.salutation(displayName)}
            </p>
            <p className="m-0">{t.buttonResigned.bodyParagraph1(BUTTON_RESIGNED_HITS, ptoYear)}</p>
            <p className="m-0">{t.buttonResigned.bodyParagraph2}</p>
            <div className="pt-1 flex items-end justify-between gap-2">
              <p className="m-0 font-ed-display italic font-semibold text-zinc-900">
                {t.buttonResigned.signOff}
              </p>
              <span
                className="shrink-0 font-ed-mono text-[10px] font-black tracking-[0.14em] uppercase px-2 py-0.5 rounded-sm border-[1.5px] -rotate-6 select-none"
                style={{
                  color: '#c8230c',
                  borderColor: 'rgba(200, 35, 12, 0.72)',
                  backgroundColor: 'rgba(255, 59, 31, 0.08)',
                }}
              >
                {t.buttonResigned.stampLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Thumb-Friendly Actions */}
        <div
          className={`mt-4 flex flex-col gap-2 transition-opacity duration-150 ${
            armed ? 'opacity-100' : 'opacity-65'
          }`}
        >
          <button
            id="button-resigned-accept-btn"
            type="button"
            aria-disabled={!armed}
            onClick={() => {
              if (!armedRef.current) return;
              soundEngine.playEmptySocketKnock();
              onAcceptResignation();
            }}
            className={`w-full min-h-[46px] font-ed-mono text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl text-white transition ${
              armed ? 'cursor-pointer hover:brightness-110 active:scale-[0.98]' : 'cursor-default'
            }`}
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {t.buttonResigned.acceptBtn}
          </button>

          <button
            id="button-resigned-reset-btn"
            type="button"
            aria-disabled={!armed}
            onClick={() => {
              if (!armedRef.current) return;
              onResetDesk();
            }}
            className={`w-full min-h-[44px] font-ed-mono text-xs font-semibold py-2.5 px-4 rounded-xl border transition ${
              armed ? 'cursor-pointer hover:opacity-90 active:scale-[0.98]' : 'cursor-default'
            }`}
            style={{
              backgroundColor: 'var(--card2)',
              borderColor: 'var(--rule)',
              color: 'var(--ink2)',
            }}
          >
            {t.buttonResigned.resetDeskBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
