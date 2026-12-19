import { useEffect, useRef, useState } from 'react';
import { SITE_URL } from '../config';
import { CULPRITS, getCulpritLabel } from '../data/culprits';
import { SPICE_META, type RenderedLetter } from '../data/templates';
import {
  copyCardBlobToClipboard,
  downloadCardBlob,
  renderShareCardBlob,
  shareCardBlob,
} from '../lib/shareCard';
import { soundEngine } from '../lib/sound';
import type { CulpritId, SpiceLevel } from '../types/protocol';
import { HoldConfirmButton } from './HoldConfirmButton';
import { SpiceDial } from './SpiceDial';

interface ResignationDrawerProps {
  fired: boolean;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
  spice: SpiceLevel;
  onChangeSpice: (level: SpiceLevel) => void;
  culprit: CulpritId | null;
  onSelectCulprit: (culprit: CulpritId | null) => void;
  bossName: string;
  yourName: string;
  lastDay: string;
  onChangeBossName: (value: string) => void;
  onChangeYourName: (value: string) => void;
  onChangeLastDay: (value: string) => void;
  letter: RenderedLetter;
  wantToQuit24h: number;
  hasSentEmail: boolean;
  onConfirmSent: () => void;
  autoEscalatedAt40?: boolean;
  suppressPeek?: boolean;
}

export function ResignationDrawer({
  fired,
  drawerOpen,
  onOpenDrawer,
  onCloseDrawer,
  spice,
  onChangeSpice,
  culprit,
  onSelectCulprit,
  bossName,
  yourName,
  lastDay,
  onChangeBossName,
  onChangeYourName,
  onChangeLastDay,
  letter,
  wantToQuit24h,
  hasSentEmail,
  onConfirmSent,
  autoEscalatedAt40 = false,
  suppressPeek = false,
}: ResignationDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [cardPreviewUrl, setCardPreviewUrl] = useState<string | null>(null);

  const copyTimerRef = useRef<number | null>(null);
  const copyImgTimerRef = useRef<number | null>(null);
  const shareFeedbackTimerRef = useRef<number | null>(null);

  const meta = SPICE_META[spice];
  const culpritLabel = getCulpritLabel(culprit);
  const mailtoHref = `mailto:?subject=${encodeURIComponent(letter.subject)}&body=${encodeURIComponent(letter.body)}`;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current);
      if (shareFeedbackTimerRef.current !== null) {
        window.clearTimeout(shareFeedbackTimerRef.current);
      }
    };
  }, []);

  // Revoke object URL whenever it changes or on unmount
  useEffect(() => {
    return () => {
      if (cardPreviewUrl) URL.revokeObjectURL(cardPreviewUrl);
    };
  }, [cardPreviewUrl]);

  // Pre-render 4:5 share card PNG blob & object URL whenever modal opens or letter data changes
  useEffect(() => {
    if (!cardModalOpen) {
      setCardBlob(null);
      setCardPreviewUrl(null);
      return;
    }
    let cancelled = false;

    void renderShareCardBlob({
      spice,
      bossName: letter.bossName,
      yourName: letter.yourName,
      subject: letter.subject,
      body: letter.body,
      culpritLabel,
      wantToQuit24h,
    }).then((blob) => {
      if (cancelled || !blob) return;
      setCardBlob(blob);
      setCardPreviewUrl(URL.createObjectURL(blob));
    });

    return () => {
      cancelled = true;
    };
  }, [
    cardModalOpen,
    spice,
    letter.bossName,
    letter.yourName,
    letter.subject,
    letter.body,
    culpritLabel,
    wantToQuit24h,
  ]);

  // Close drawer or card modal with Escape key
  useEffect(() => {
    if (!drawerOpen && !cardModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cardModalOpen) setCardModalOpen(false);
        else if (drawerOpen) onCloseDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, cardModalOpen, onCloseDrawer]);

  const handleCopy = async () => {
    const fullText = `Subject: ${letter.subject}\n\n${letter.body}`;
    soundEngine.playCopyClick();
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback via temporary textarea
      const ta = document.createElement('textarea');
      ta.value = fullText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const showCardFeedback = (msg: string) => {
    setShareFeedback(msg);
    if (shareFeedbackTimerRef.current !== null) {
      window.clearTimeout(shareFeedbackTimerRef.current);
    }
    shareFeedbackTimerRef.current = window.setTimeout(() => setShareFeedback(null), 2400);
  };

  const cardFilename = `the-quit-button-level-${spice}.png`;

  const handleShareCard = async () => {
    if (!cardBlob) return;
    soundEngine.playCopyClick();
    const outcome = await shareCardBlob(cardBlob, {
      filename: cardFilename,
      title: 'The Quit Button',
      text: `Ejection Notice · ${SITE_URL}`,
    });
    if (outcome === 'shared') {
      showCardFeedback('Shared ✓');
    } else if (outcome === 'copied') {
      showCardFeedback('Copied image — paste it anywhere ✓');
    } else if (outcome === 'downloaded') {
      showCardFeedback('Saved PNG ✓');
    } else if (outcome === 'failed') {
      showCardFeedback('Long-press the image to copy or share');
    }
  };

  const handleCopyCardImage = async () => {
    if (!cardBlob) return;
    soundEngine.playCopyClick();
    const outcome = await copyCardBlobToClipboard(cardBlob);
    if (outcome === 'copied') {
      setCopiedImage(true);
      if (copyImgTimerRef.current !== null) window.clearTimeout(copyImgTimerRef.current);
      copyImgTimerRef.current = window.setTimeout(() => setCopiedImage(false), 2000);
      showCardFeedback('Copied image — paste it anywhere ✓');
    } else {
      showCardFeedback('Long-press the image above to copy or share');
    }
  };

  const handleDownloadCard = () => {
    if (!cardBlob) return;
    soundEngine.playCopyClick();
    downloadCardBlob(cardBlob, cardFilename);
    showCardFeedback('Saved PNG ✓');
  };

  const showPeek = fired && !drawerOpen && !suppressPeek;

  return (
    <>
      {/* Compact Floating Letter Pill (FIRED state — keeps desk & button completely mashable) */}
      <div
        id="peek-sheet"
        aria-hidden={!showPeek}
        className={`drawer-sheet fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pointer-events-none ${
          showPeek ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        }`}
        style={{
          paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        }}
      >
        <button
          id="open-drawer-btn"
          type="button"
          tabIndex={showPeek ? 0 : -1}
          onClick={onOpenDrawer}
          aria-label={`Open Level ${spice} ${meta.shortLabel} resignation letter draft`}
          className={`inline-flex items-center gap-2 max-w-[calc(100vw-1.5rem)] sm:max-w-[520px] rounded-full border pl-3 pr-1.5 py-1.5 backdrop-blur-md cursor-pointer transition hover:brightness-110 active:scale-[0.98] ${
            showPeek ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
          style={{
            backgroundColor: 'var(--desk-pill-bg)',
            borderColor: 'var(--peek-border)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.38)',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0 dot-pulse"
            style={{ backgroundColor: 'var(--accent)' }}
            aria-hidden="true"
          />
          <span
            id="peek-badge"
            className="font-ed-mono text-[11px] font-bold tracking-wider uppercase whitespace-nowrap shrink-0"
            style={{ color: 'var(--ink)' }}
          >
            L{spice} · {meta.shortLabel}
          </span>
          <span
            id="peek-preview"
            className="hidden sm:inline text-xs truncate min-w-0"
            style={{ color: 'var(--ink2)' }}
          >
            — {letter.subject}
          </span>
          <span
            className="shrink-0 font-ed-mono text-[11px] font-bold tracking-wide uppercase px-2.5 py-1 rounded-full text-white whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            LETTER ↑
          </span>
        </button>
      </div>

      {/* VIEW 2: Full Resignation Letter Drawer (Preserved Dark Hardware C Console) */}
      <div
        id="full-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Resignation console"
        aria-hidden={!drawerOpen}
        className={`drawer-c drawer-sheet fixed inset-0 z-40 flex flex-col overflow-y-auto ${
          drawerOpen
            ? 'translate-y-0 opacity-100'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{ backgroundColor: 'var(--cp-bg)', color: 'var(--cp-text)' }}
      >
        <div
          className="sticky top-0 z-10 px-4 sm:px-6 py-3 border-b flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--cp-panel)',
            borderColor: 'var(--cp-border)',
          }}
        >
          <div>
            <div className="font-ed-mono text-xs font-bold tracking-widest uppercase">
              RESIGNATION CONSOLE
            </div>
            <div className="font-ed-mono text-xs" style={{ color: 'var(--cp-muted)' }}>
              ZERO-LATENCY · NO ACCOUNT REQUIRED
            </div>
          </div>
          <button
            id="close-drawer-btn"
            type="button"
            tabIndex={drawerOpen ? 0 : -1}
            onClick={() => {
              setCardModalOpen(false);
              onCloseDrawer();
            }}
            className="font-ed-mono text-xs px-2.5 py-1.5 rounded border cursor-pointer transition hover:brightness-110"
            style={{
              backgroundColor: 'var(--cp-panel-2)',
              borderColor: 'var(--cp-border-strong)',
              color: 'var(--cp-text)',
            }}
          >
            ↓ BACK TO BUTTON
          </button>
        </div>

        <div className="p-4 sm:p-6 max-w-2xl w-full mx-auto space-y-4 flex-1">
          {/* Ejection Confirmed Banner */}
          {hasSentEmail && (
            <div
              id="ejection-banner"
              role="status"
              className="p-3 border font-ed-mono text-xs"
              style={{
                backgroundColor: 'rgba(52, 211, 153, 0.14)',
                borderColor: 'var(--cp-green)',
                color: 'var(--cp-green)',
                borderRadius: 'var(--cp-radius)',
              }}
            >
              ✓ EJECTION CONFIRMED // GODSPEED. LOGGED TO GLOBAL BOARD.
            </div>
          )}

          {/* Auto-Escalated at 40x Impacts Banner */}
          {!hasSentEmail && autoEscalatedAt40 && (
            <div
              id="auto-escalated-banner"
              role="status"
              className="p-3 border font-ed-mono text-xs"
              style={{
                backgroundColor: 'rgba(255, 59, 31, 0.14)',
                borderColor: 'var(--cp-accent)',
                color: '#fca5a5',
                borderRadius: 'var(--cp-radius)',
              }}
            >
              40 IMPACTS LOGGED // SKIPPED STRAIGHT TO LEVEL 4: UNHINGED.
            </div>
          )}

          {/* Spice Dial */}
          <SpiceDial spice={spice} onChange={onChangeSpice} />

          {/* Structured Inline Fields */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="font-ed-mono text-xs block" style={{ color: 'var(--cp-muted)' }}>
                  BOSS&apos;S NAME
                </span>
                <input
                  id="field-boss"
                  type="text"
                  value={bossName}
                  maxLength={32}
                  onChange={(e) => onChangeBossName(e.target.value)}
                  placeholder="Alex"
                  className="w-full px-2.5 py-1.5 text-xs border"
                  style={{
                    backgroundColor: 'var(--cp-counter-bg)',
                    borderColor: 'var(--cp-border-strong)',
                    color: 'var(--cp-text)',
                    borderRadius: 'var(--cp-radius)',
                  }}
                />
              </label>

              <label className="block space-y-1">
                <span className="font-ed-mono text-xs block" style={{ color: 'var(--cp-muted)' }}>
                  YOUR NAME
                </span>
                <input
                  id="field-you"
                  type="text"
                  value={yourName}
                  maxLength={32}
                  onChange={(e) => onChangeYourName(e.target.value)}
                  placeholder="Jordan"
                  className="w-full px-2.5 py-1.5 text-xs border"
                  style={{
                    backgroundColor: 'var(--cp-counter-bg)',
                    borderColor: 'var(--cp-border-strong)',
                    color: 'var(--cp-text)',
                    borderRadius: 'var(--cp-radius)',
                  }}
                />
              </label>

              <label className="block space-y-1">
                <span className="font-ed-mono text-xs block" style={{ color: 'var(--cp-muted)' }}>
                  LAST DAY (+14D)
                </span>
                <input
                  id="field-date"
                  type="text"
                  value={lastDay}
                  maxLength={28}
                  onChange={(e) => onChangeLastDay(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border"
                  style={{
                    backgroundColor: 'var(--cp-counter-bg)',
                    borderColor: 'var(--cp-border-strong)',
                    color: 'var(--cp-text)',
                    borderRadius: 'var(--cp-radius)',
                  }}
                />
              </label>
            </div>

            {/* Reason Option Pills (mirrors main page CulpritConsole) */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between gap-2 font-ed-mono text-xs">
                <span style={{ color: 'var(--cp-muted)' }}>REASON (OPTIONAL)</span>
                <span
                  id="drawer-culprit-readout"
                  style={{ color: culpritLabel ? 'var(--cp-text)' : 'var(--cp-muted)' }}
                >
                  {culpritLabel ?? 'None selected'}
                </span>
              </div>

              <div
                id="drawer-culprit-grid"
                role="group"
                aria-label="What pushed you over the edge"
                className="flex flex-wrap gap-1.5"
              >
                {CULPRITS.map((item) => {
                  const active = culprit === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      tabIndex={drawerOpen ? 0 : -1}
                      aria-pressed={active}
                      onClick={() => onSelectCulprit(active ? null : item.id)}
                      className={`px-3 py-1.5 text-xs rounded-full border cursor-pointer transition ${
                        active ? 'font-semibold' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{
                        backgroundColor: active ? 'var(--cp-text)' : 'var(--cp-panel)',
                        borderColor: active ? 'var(--cp-text)' : 'var(--cp-border-strong)',
                        color: active ? 'var(--cp-bg)' : 'var(--cp-text)',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Crisp Light-Mode Email Preview Sheet */}
          <div className="rounded-xl bg-[#fafafa] text-[#18181b] border border-zinc-300 shadow-lg overflow-hidden select-text">
            <div className="px-3.5 py-2.5 bg-zinc-100 border-b border-zinc-200 space-y-1 text-xs">
              <div className="flex gap-2">
                <span className="text-zinc-500 w-14 shrink-0">To:</span>
                <span id="draft-to" className="font-medium truncate">
                  {letter.bossName}
                </span>
              </div>
              <div className="flex gap-2">
                <span className="text-zinc-500 w-14 shrink-0">From:</span>
                <span className="font-medium truncate">{letter.yourName}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-zinc-500 w-14 shrink-0">Subject:</span>
                <span id="draft-subject" className="font-semibold">
                  {letter.subject}
                </span>
              </div>
            </div>
            <div id="draft-body" className="p-3.5 sm:p-4 text-sm leading-relaxed whitespace-pre-line">
              {letter.body}
            </div>
            {culpritLabel && (
              <div className="px-3.5 sm:px-4 pb-3.5">
                <span className="inline-block font-ed-mono text-xs font-bold uppercase tracking-wider px-2 py-1 rounded bg-zinc-900 text-zinc-50">
                  TRIGGER: {culpritLabel}
                </span>
              </div>
            )}
          </div>

          {/* Output Action Row */}
          <div className="grid grid-cols-3 gap-2">
            <button
              id="btn-copy"
              type="button"
              onClick={handleCopy}
              className="font-ed-mono text-xs font-bold py-2.5 px-2 border cursor-pointer transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--cp-panel-2)',
                borderColor: copied ? 'var(--cp-green)' : 'var(--cp-border-strong)',
                color: copied ? 'var(--cp-green)' : 'var(--cp-text)',
                borderRadius: 'var(--cp-radius)',
              }}
            >
              {copied ? 'COPIED ✓' : 'COPY TEXT'}
            </button>

            <a
              id="btn-mailto"
              href={mailtoHref}
              className="font-ed-mono text-xs font-bold py-2.5 px-2 border text-center transition hover:brightness-110 flex items-center justify-center no-underline"
              style={{
                backgroundColor: 'var(--cp-panel-2)',
                borderColor: 'var(--cp-border-strong)',
                color: 'var(--cp-text)',
                borderRadius: 'var(--cp-radius)',
              }}
            >
              OPEN EMAIL
            </a>

            <button
              id="btn-share-card"
              type="button"
              onClick={() => {
                soundEngine.playCopyClick();
                setCardModalOpen(true);
              }}
              className="font-ed-mono text-xs font-bold py-2.5 px-2 text-white cursor-pointer transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--cp-accent)',
                borderRadius: 'var(--cp-radius)',
              }}
            >
              4:5 CARD ↗
            </button>
          </div>

          {/* Hold 1.5s · I Actually Sent It */}
          <HoldConfirmButton hasSentEmail={hasSentEmail} onConfirm={onConfirmSent} />
        </div>
      </div>

      {/* VIEW 3: 4:5 Share Card Preview Modal (1080x1350 Native Canvas) */}
      {cardModalOpen && (
        <div
          id="share-card-modal"
          role="dialog"
          aria-modal="true"
          aria-label="4:5 Share Card preview"
          className="drawer-c fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(8, 11, 13, 0.92)' }}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-4 space-y-3 shadow-2xl"
            style={{
              backgroundColor: 'var(--cp-panel)',
              borderColor: 'var(--cp-border-strong)',
              color: 'var(--cp-text)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-ed-mono text-xs font-bold uppercase tracking-wider m-0">
                  4:5 SHARE CARD
                </h2>
                <p className="font-ed-mono text-xs m-0" style={{ color: 'var(--cp-muted)' }}>
                  1080×1350 PNG · READY FOR GROUP CHATS
                </p>
              </div>
              <button
                id="back-from-card-btn"
                type="button"
                onClick={() => setCardModalOpen(false)}
                className="font-ed-mono text-xs px-2.5 py-1.5 rounded border cursor-pointer"
                style={{
                  backgroundColor: 'var(--cp-panel-2)',
                  borderColor: 'var(--cp-border-strong)',
                  color: 'var(--cp-text)',
                }}
              >
                ✕ CLOSE
              </button>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div
                className="w-full max-w-[340px] aspect-[4/5] rounded-xl overflow-hidden shadow-2xl border"
                style={{
                  borderColor: 'var(--cp-border-strong)',
                  backgroundColor: '#111214',
                }}
              >
                {cardPreviewUrl && (
                  <img
                    id="share-canvas"
                    src={cardPreviewUrl}
                    alt={`4:5 resignation card — Level ${spice}: ${meta.name}`}
                    className="w-full h-full block object-contain"
                  />
                )}
              </div>
              <p className="font-ed-mono text-[10px] m-0" style={{ color: 'var(--cp-muted)' }}>
                Tip: long-press image on phone to Copy, Share, or Save to Photos
              </p>
            </div>

            <div className="space-y-2">
              <button
                id="share-card-primary-btn"
                type="button"
                disabled={!cardBlob}
                onClick={() => void handleShareCard()}
                className="w-full font-ed-mono text-xs font-bold py-2.5 px-3 text-white cursor-pointer transition hover:brightness-110 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--cp-accent)',
                  borderRadius: 'var(--cp-radius)',
                }}
              >
                SHARE CARD →
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  id="copy-card-image-btn"
                  type="button"
                  disabled={!cardBlob}
                  onClick={() => void handleCopyCardImage()}
                  className="font-ed-mono text-xs font-bold py-2 px-3 border cursor-pointer transition hover:brightness-110 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--cp-panel-2)',
                    borderColor: copiedImage ? 'var(--cp-green)' : 'var(--cp-border-strong)',
                    color: copiedImage ? 'var(--cp-green)' : 'var(--cp-text)',
                    borderRadius: 'var(--cp-radius)',
                  }}
                >
                  {copiedImage ? 'COPIED IMAGE ✓' : 'COPY IMAGE'}
                </button>

                <button
                  id="download-card-btn"
                  type="button"
                  disabled={!cardBlob}
                  onClick={handleDownloadCard}
                  className="font-ed-mono text-xs font-bold py-2 px-3 border cursor-pointer transition hover:brightness-110 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--cp-panel-2)',
                    borderColor: 'var(--cp-border-strong)',
                    color: 'var(--cp-text)',
                    borderRadius: 'var(--cp-radius)',
                  }}
                >
                  SAVE PNG
                </button>
              </div>

              {shareFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  className="font-ed-mono text-[11px] text-center m-0 pt-0.5"
                  style={{ color: 'var(--cp-green)' }}
                >
                  {shareFeedback}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
