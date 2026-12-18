import { useEffect, useRef, useState } from 'react';
import type { CheckInReport } from '../lib/officeIntervention';
import {
  renderFriendCheckInCardToCanvas,
  shareOrDownloadFriendCard,
  type FriendCheckInCardData,
} from '../lib/shareCard';
import { soundEngine } from '../lib/sound';

interface CheckInModalProps {
  open: boolean;
  report: CheckInReport;
  isDeskShattered: boolean;
  onClose: () => void;
  onOpenUnhingedDraft: () => void;
  onResetDesk: () => void;
}

export function CheckInModal({
  open,
  report,
  isDeskShattered,
  onClose,
  onOpenUnhingedDraft,
  onResetDesk,
}: CheckInModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const cardData: FriendCheckInCardData = {
    sessionImpacts: report.sessionImpacts,
    desksDestroyed: report.desksDestroyed,
    slamsPerSec: report.slamsPerSec,
    culpritLabel: report.culpritLabel,
    cardHeadline: report.cardHeadline,
    cardFooterNote: report.cardFooterNote,
    shareText: report.shareText,
  };

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    void renderFriendCheckInCardToCanvas(canvasRef.current, {
      sessionImpacts: report.sessionImpacts,
      desksDestroyed: report.desksDestroyed,
      slamsPerSec: report.slamsPerSec,
      culpritLabel: report.culpritLabel,
      cardHeadline: report.cardHeadline,
      cardFooterNote: report.cardFooterNote,
      shareText: report.shareText,
    });
  }, [
    open,
    report.sessionImpacts,
    report.desksDestroyed,
    report.slamsPerSec,
    report.culpritLabel,
    report.cardHeadline,
    report.cardFooterNote,
    report.shareText,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const setTemporaryFeedback = (msg: string) => {
    setShareFeedback(msg);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2600);
  };

  const handleShareCard = async (preferNativeShare: boolean) => {
    if (!canvasRef.current) return;
    soundEngine.playCopyClick();
    const outcome = await shareOrDownloadFriendCard(
      canvasRef.current,
      cardData,
      preferNativeShare,
    );
    if (outcome === 'shared') {
      setTemporaryFeedback('Ready to send to a friend ✓');
    } else if (outcome === 'downloaded') {
      setTemporaryFeedback('Saved PNG — drop it in the group chat ✓');
    } else {
      setTemporaryFeedback('Could not export card — try Copy Text');
    }
  };

  const handleCopyText = async () => {
    soundEngine.playCopyClick();
    try {
      await navigator.clipboard.writeText(report.shareText);
      setCopied(true);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = report.shareText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
      } finally {
        document.body.removeChild(ta);
      }
    }
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      id="checkin-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-black/75 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="checkin-modal"
        className="checkin-modal-enter w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl my-auto"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--rule)',
          color: 'var(--ink)',
          boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.78)',
        }}
      >
        {/* Top Eyebrow + Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full dot-pulse"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            />
            <span
              className="font-ed-mono text-[11px] font-bold tracking-widest uppercase"
              style={{ color: 'var(--accent)' }}
            >
              WELLNESS CHECK // {report.sessionImpacts} IMPACTS
            </span>
          </div>
          <button
            id="checkin-close-x"
            type="button"
            onClick={onClose}
            aria-label="Close wellness check-in"
            className="w-7 h-7 rounded-lg border flex items-center justify-center text-sm cursor-pointer transition hover:opacity-80"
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
          id="checkin-modal-title"
          className="font-ed-display font-bold text-2xl sm:text-[26px] leading-tight tracking-tight mt-3 mb-1.5"
          style={{ color: 'var(--ink)' }}
        >
          {report.headline}
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed m-0" style={{ color: 'var(--ink2)' }}>
          {report.subcopy}
        </p>

        {/* Live 4:5 Friend Share Card Canvas Preview */}
        <div className="mt-4 flex justify-center">
          <div
            className="w-full max-w-[260px] sm:max-w-[280px] aspect-[4/5] rounded-xl overflow-hidden border"
            style={{
              borderColor: 'var(--rule)',
              backgroundColor: '#111214',
              boxShadow: '0 14px 32px -12px rgba(0, 0, 0, 0.65)',
            }}
          >
            <canvas
              ref={canvasRef}
              id="friend-checkin-canvas"
              className="w-full h-full block"
              aria-label={`Shareable check-in card: ${report.cardHeadline}`}
            />
          </div>
        </div>

        {/* Share / Save / Copy Actions */}
        <div className="mt-4 space-y-2">
          <button
            id="share-friend-card-btn"
            type="button"
            onClick={() => void handleShareCard(true)}
            className="w-full font-ed-mono text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl text-white cursor-pointer transition hover:brightness-110"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            SHARE CARD WITH A FRIEND →
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              id="download-friend-card-btn"
              type="button"
              onClick={() => void handleShareCard(false)}
              className="font-ed-mono text-xs font-semibold py-2 px-3 rounded-xl border cursor-pointer transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--card2)',
                borderColor: 'var(--rule)',
                color: 'var(--ink)',
              }}
            >
              SAVE PNG
            </button>
            <button
              id="copy-friend-text-btn"
              type="button"
              onClick={() => void handleCopyText()}
              className="font-ed-mono text-xs font-semibold py-2 px-3 rounded-xl border cursor-pointer transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--card2)',
                borderColor: 'var(--rule)',
                color: copied ? 'var(--good)' : 'var(--ink)',
              }}
            >
              {copied ? 'COPIED ✓' : 'COPY TEXT'}
            </button>
          </div>

          {shareFeedback && (
            <p
              role="status"
              aria-live="polite"
              className="font-ed-mono text-[11px] text-center m-0 pt-0.5"
              style={{ color: 'var(--stamp)' }}
            >
              {shareFeedback}
            </p>
          )}
        </div>

        {/* Quiet Footer Escape Hatches */}
        <div
          className="mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2 font-ed-mono text-[11px]"
          style={{ borderColor: 'var(--rule2)' }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenUnhingedDraft}
              className="cursor-pointer underline underline-offset-2 transition hover:opacity-80"
              style={{ color: 'var(--ink2)' }}
            >
              Open Level 4 draft
            </button>
            {isDeskShattered && (
              <button
                type="button"
                onClick={onResetDesk}
                className="cursor-pointer underline underline-offset-2 transition hover:opacity-80"
                style={{ color: 'var(--stamp)' }}
              >
                Get a new desk
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer transition hover:opacity-80"
            style={{ color: 'var(--ink3)' }}
          >
            I&apos;m fine, close
          </button>
        </div>
      </div>
    </div>
  );
}
