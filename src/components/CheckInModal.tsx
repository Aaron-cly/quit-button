import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import type { CheckInReport } from '../lib/officeIntervention';
import {
  copyCardBlobToClipboard,
  downloadCardBlob,
  renderFriendCheckInCardAsset,
  shareCardBlob,
} from '../lib/shareCard';
import { soundEngine } from '../lib/sound';

/** Brief guard window so rapid mashing across slam #60 / #100 doesn't dismiss or tap actions */
const CHECK_IN_ARM_DELAY_MS = 650;

interface CheckInModalProps {
  open: boolean;
  report: CheckInReport;
  isDeskShattered: boolean;
  smashMode?: boolean;
  onClose: () => void;
  onOpenUnhingedDraft: () => void;
  onResetDesk: () => void;
}

export function CheckInModal({
  open,
  report,
  isDeskShattered,
  smashMode = false,
  onClose,
  onOpenUnhingedDraft,
  onResetDesk,
}: CheckInModalProps) {
  const { locale, t } = useI18n();
  const feedbackTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const copyImgTimerRef = useRef<number | null>(null);
  const armTimerRef = useRef<number | null>(null);
  const armedRef = useRef(false);

  const [armed, setArmed] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current);
      if (armTimerRef.current !== null) window.clearTimeout(armTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      setCardBlob(null);
      setCardPreviewUrl(null);
      return;
    }
    let cancelled = false;
    void renderFriendCheckInCardAsset({
      sessionImpacts: report.sessionImpacts,
      desksDestroyed: report.desksDestroyed,
      slamsPerSec: report.slamsPerSec,
      finishTime: report.finishTime,
      smashMode,
      culpritLabel: report.culpritLabel,
      cardHeadline: report.cardHeadline,
      cardFooterNote: report.cardFooterNote,
      shareText: report.shareText,
      locale,
    }).then((asset) => {
      if (cancelled || !asset) return;
      setCardBlob(asset.blob);
      setCardPreviewUrl(asset.dataUrl);
    });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    smashMode,
    report.sessionImpacts,
    report.desksDestroyed,
    report.slamsPerSec,
    report.finishTime,
    report.culpritLabel,
    report.cardHeadline,
    report.cardFooterNote,
    report.shareText,
    locale,
  ]);

  useEffect(() => {
    if (!open) {
      if (armTimerRef.current !== null) {
        window.clearTimeout(armTimerRef.current);
        armTimerRef.current = null;
      }
      armedRef.current = false;
      setArmed(false);
      return;
    }

    armedRef.current = false;
    setArmed(false);
    armTimerRef.current = window.setTimeout(() => {
      armTimerRef.current = null;
      armedRef.current = true;
      setArmed(true);
    }, CHECK_IN_ARM_DELAY_MS);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!armedRef.current) return;
        onClose();
        return;
      }
      if (!armedRef.current && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (armTimerRef.current !== null) {
        window.clearTimeout(armTimerRef.current);
        armTimerRef.current = null;
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  const setTemporaryFeedback = (msg: string) => {
    setShareFeedback(msg);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2600);
  };

  const cardFilename = smashMode
    ? `the-quit-button-smash-${report.sessionImpacts}.png`
    : `the-quit-button-sos-${report.sessionImpacts}x.png`;

  const handleShareCard = async () => {
    if (!armedRef.current || !cardBlob) return;
    soundEngine.playCopyClick();
    const outcome = await shareCardBlob(cardBlob, {
      filename: cardFilename,
      title: smashMode ? t.shareCardCanvas.smashShareTitle : t.shareCardCanvas.friendShareTitle,
      text: report.shareText,
    });
    if (outcome === 'shared') {
      setTemporaryFeedback(t.checkIn.feedbackShared);
    } else if (outcome === 'copied') {
      setTemporaryFeedback(t.checkIn.feedbackCopied);
    } else if (outcome === 'downloaded') {
      setTemporaryFeedback(t.checkIn.feedbackDownloaded);
    } else if (outcome === 'failed') {
      setTemporaryFeedback(t.checkIn.feedbackFailed);
    }
  };

  const handleCopyImage = async () => {
    if (!armedRef.current || !cardBlob) return;
    soundEngine.playCopyClick();
    const outcome = await copyCardBlobToClipboard(cardBlob);
    if (outcome === 'copied') {
      setCopiedImage(true);
      if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current);
      copyImgTimerRef.current = window.setTimeout(() => setCopiedImage(false), 2000);
      setTemporaryFeedback(t.checkIn.feedbackCopied);
    } else {
      setTemporaryFeedback(t.checkIn.feedbackCopyUnsupported);
    }
  };

  const handleDownloadCard = () => {
    if (!armedRef.current || !cardBlob) return;
    soundEngine.playCopyClick();
    downloadCardBlob(cardBlob, cardFilename);
    setTemporaryFeedback(t.checkIn.feedbackDownloaded);
  };

  const handleCopyText = async () => {
    if (!armedRef.current) return;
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

  const guardBarStyle = {
    backgroundColor: 'var(--accent)',
    '--guard-dur': `${CHECK_IN_ARM_DELAY_MS}ms`,
  } as CSSProperties;

  return (
    <div
      id="checkin-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
      aria-busy={!armed}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto bg-black/75 backdrop-blur-xs touch-manipulation"
      onClick={(e) => {
        if (armedRef.current && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="checkin-modal"
        className="checkin-modal-enter relative overflow-hidden w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl my-auto"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--rule)',
          color: 'var(--ink)',
          boxShadow: '0 24px 64px -16px rgba(0, 0, 0, 0.78)',
        }}
      >
        {!armed && (
          <div
            aria-hidden="true"
            className="reason-guard-bar pointer-events-none absolute inset-x-0 top-0 h-[3px]"
            style={guardBarStyle}
          />
        )}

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
              {smashMode
                ? t.checkIn.eyebrowSmash(report.sessionImpacts)
                : t.checkIn.eyebrowNormal(report.sessionImpacts)}
            </span>
          </div>
          <button
            id="checkin-close-x"
            type="button"
            aria-disabled={!armed}
            onClick={() => {
              if (armedRef.current) onClose();
            }}
            aria-label={t.checkIn.closeAria}
            className={`w-7 h-7 rounded-lg border flex items-center justify-center text-sm transition ${
              armed ? 'cursor-pointer hover:opacity-80' : 'cursor-default opacity-50'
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
          id="checkin-modal-title"
          className="font-ed-display font-bold text-2xl sm:text-[26px] leading-tight tracking-tight mt-3 mb-1.5"
          style={{ color: 'var(--ink)' }}
        >
          {report.headline}
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed m-0" style={{ color: 'var(--ink2)' }}>
          {report.subcopy}
        </p>

        {/* Live 4:5 Friend Share Card Preview */}
        <div className="mt-4 flex flex-col items-center gap-1.5">
          <div
            className="w-full max-w-[260px] sm:max-w-[280px] aspect-[4/5] rounded-xl overflow-hidden border"
            style={{
              borderColor: 'var(--rule)',
              backgroundColor: '#111214',
              boxShadow: '0 14px 32px -12px rgba(0, 0, 0, 0.65)',
            }}
          >
            {cardPreviewUrl && (
              <img
                id="friend-checkin-canvas"
                src={cardPreviewUrl}
                alt={t.checkIn.imgAlt(report.cardHeadline)}
                className="w-full h-full block object-contain select-auto"
                style={{ WebkitTouchCallout: 'default' }}
              />
            )}
          </div>
          <p className="font-ed-mono text-[10px] m-0" style={{ color: 'var(--ink3)' }}>
            {t.checkIn.longPressTip}
          </p>
        </div>

        {/* Share / Copy / Save Actions */}
        <div className="mt-4 space-y-2">
          <button
            id="share-friend-card-btn"
            type="button"
            disabled={!cardBlob}
            onClick={() => void handleShareCard()}
            className="w-full font-ed-mono text-xs font-bold tracking-wider uppercase py-2.5 px-4 rounded-xl text-white cursor-pointer transition hover:brightness-110 disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {t.checkIn.shareFriendBtn}
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              id="copy-friend-image-btn"
              type="button"
              disabled={!cardBlob}
              onClick={() => void handleCopyImage()}
              className="font-ed-mono text-[11px] font-semibold py-2 px-2 rounded-xl border cursor-pointer transition hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--card2)',
                borderColor: copiedImage ? 'var(--good)' : 'var(--rule)',
                color: copiedImage ? 'var(--good)' : 'var(--ink)',
              }}
            >
              {copiedImage ? t.checkIn.copiedBtn : t.checkIn.copyImgBtn}
            </button>
            <button
              id="copy-friend-text-btn"
              type="button"
              onClick={() => void handleCopyText()}
              className="font-ed-mono text-[11px] font-semibold py-2 px-2 rounded-xl border cursor-pointer transition hover:opacity-90"
              style={{
                backgroundColor: 'var(--card2)',
                borderColor: copied ? 'var(--good)' : 'var(--rule)',
                color: copied ? 'var(--good)' : 'var(--ink)',
              }}
            >
              {copied ? t.checkIn.copiedBtn : t.checkIn.copyTextBtn}
            </button>
            <button
              id="download-friend-card-btn"
              type="button"
              disabled={!cardBlob}
              onClick={handleDownloadCard}
              className="font-ed-mono text-[11px] font-semibold py-2 px-2 rounded-xl border cursor-pointer transition hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--card2)',
                borderColor: 'var(--rule)',
                color: 'var(--ink)',
              }}
            >
              {t.checkIn.savePngBtn}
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
              aria-disabled={!armed}
              onClick={() => {
                if (armedRef.current) onOpenUnhingedDraft();
              }}
              className={`underline underline-offset-2 transition ${
                armed ? 'cursor-pointer hover:opacity-80' : 'cursor-default opacity-50'
              }`}
              style={{ color: 'var(--ink2)' }}
            >
              {t.checkIn.openLevel4Btn}
            </button>
            {isDeskShattered && (
              <button
                type="button"
                aria-disabled={!armed}
                onClick={() => {
                  if (armedRef.current) onResetDesk();
                }}
                className={`underline underline-offset-2 transition ${
                  armed ? 'cursor-pointer hover:opacity-80' : 'cursor-default opacity-50'
                }`}
                style={{ color: 'var(--stamp)' }}
              >
                {t.checkIn.getNewDeskBtn}
              </button>
            )}
          </div>

          <button
            type="button"
            aria-disabled={!armed}
            onClick={() => {
              if (armedRef.current) onClose();
            }}
            className={`transition ${
              armed ? 'cursor-pointer hover:opacity-80' : 'cursor-default opacity-50'
            }`}
            style={{ color: 'var(--ink3)' }}
          >
            {t.checkIn.imFineCloseBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
