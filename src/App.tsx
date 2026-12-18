import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckInModal } from './components/CheckInModal';
import { CulpritConsole } from './components/CulpritConsole';
import { EditorialTelemetry } from './components/EditorialTelemetry';
import { EnvelopeRevealOverlay } from './components/EnvelopeRevealOverlay';
import { OfficePingStack } from './components/OfficePingStack';
import { OfficeWallClock } from './components/OfficeWallClock';
import { OverheadDeskStage } from './components/OverheadDeskStage';
import { RepeatCallout } from './components/RepeatCallout';
import { ResignationDrawer } from './components/ResignationDrawer';
import { TopUtilityBar } from './components/TopUtilityBar';
import { PRESS_SOCKET_COOLDOWN_MS, SITE_URL } from './config';
import { getCulpritLabel } from './data/culprits';
import { renderLetter } from './data/templates';
import { RealtimeClient, type RealtimeState } from './lib/realtime';
import { SHATTER_HITS } from './lib/deskPhysics';
import type { EnvelopeOrigin } from './lib/envelopeSequence';
import {
  AUTO_DRAFT_HITS,
  CHECK_IN_MODAL_HITS,
  type OfficePing,
  buildCheckInReport,
  getOfficePingForImpact,
} from './lib/officeIntervention';
import { soundEngine } from './lib/sound';
import {
  type LocalUserState,
  type SurfaceMode,
  getRepeatCallout,
  loadLocalState,
  recordLocalPress,
  recordLocalSent,
  saveLocalState,
} from './lib/storage';
import type { CulpritId, SpiceLevel } from './types/protocol';

const INITIAL_REALTIME: RealtimeState = {
  wantToQuit24h: 0,
  actuallySentAllTime: 0,
  activeUsers: null,
  lastSignalAt: null,
  recentEvents: [],
  connected: false,
  transport: 'connecting',
};

export function App() {
  const [localState, setLocalState] = useState<LocalUserState>(() => {
    const loaded = loadLocalState();
    soundEngine.setMuted(loaded.soundMuted);
    return loaded;
  });

  const [realtime, setRealtime] = useState<RealtimeState>(INITIAL_REALTIME);
  const [optimisticQuitDelta, setOptimisticQuitDelta] = useState(0);
  const [optimisticSentDelta, setOptimisticSentDelta] = useState(0);

  // Core interaction state machine
  const [coverOpen, setCoverOpen] = useState(false);
  const [fired, setFired] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sessionImpacts, setSessionImpacts] = useState(0);
  const [deskHits, setDeskHits] = useState(0);
  const [desksDestroyed, setDesksDestroyed] = useState(0);
  const [impactSeq, setImpactSeq] = useState(0);

  // Hidden high-click escalation state (20x ping, 40x button break + envelope reveal, 60x check-in card)
  const [activePings, setActivePings] = useState<OfficePing[]>([]);
  const [autoEscalatedAt40, setAutoEscalatedAt40] = useState(false);
  const [buttonBroken, setButtonBroken] = useState(false);
  const [buttonBurstSeq, setButtonBurstSeq] = useState(0);
  const [envelopeRevealOpen, setEnvelopeRevealOpen] = useState(false);
  const [envelopeOrigin, setEnvelopeOrigin] = useState<EnvelopeOrigin | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInElapsedMs, setCheckInElapsedMs] = useState(1000);

  // Resignation draft controls
  const [culprit, setCulprit] = useState<CulpritId | null>(null);
  const [spice, setSpice] = useState<SpiceLevel>(1);
  const [customReason, setCustomReason] = useState('');

  const realtimeClientRef = useRef<RealtimeClient | null>(null);
  const lastGlobalPressAtRef = useRef<number>(0);
  const sessionImpactsRef = useRef<number>(0);
  const firstImpactAtRef = useRef<number | null>(null);
  const autoDraftTriggeredRef = useRef<boolean>(false);
  const checkInTriggeredRef = useRef<boolean>(false);
  const pingTimersRef = useRef<Map<string, number>>(new Map());
  const milestoneTimerRef = useRef<number | null>(null);

  const surface: SurfaceMode = localState.surfacePreference ?? 'dark';

  // Persist local state changes
  useEffect(() => {
    saveLocalState(localState);
    soundEngine.setMuted(localState.soundMuted);
  }, [localState]);

  // Sync page chrome background with Dark / Light surface
  useEffect(() => {
    document.body.style.backgroundColor = surface === 'dark' ? '#0D1316' : '#EBF0ED';
    document.body.style.color = surface === 'dark' ? '#E1E9E6' : '#13212A';
  }, [surface]);

  // Connect WebSocket + HTTP fallback realtime hub
  useEffect(() => {
    const client = new RealtimeClient({
      onState: (nextState) => {
        setRealtime(nextState);
        setOptimisticQuitDelta(0);
        setOptimisticSentDelta(0);
      },
    });
    realtimeClientRef.current = client;
    client.start();

    return () => {
      client.stop();
      realtimeClientRef.current = null;
    };
  }, []);

  // Clean up escalation timers on unmount
  useEffect(() => {
    const pingTimers = pingTimersRef.current;
    return () => {
      for (const timerId of pingTimers.values()) {
        window.clearTimeout(timerId);
      }
      pingTimers.clear();
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
    };
  }, []);

  const displayedQuit24h = realtime.wantToQuit24h + optimisticQuitDelta;
  const displayedSentAllTime = realtime.actuallySentAllTime + optimisticSentDelta;

  const repeatCallout = useMemo(
    () => getRepeatCallout(localState, sessionImpacts),
    [localState, sessionImpacts],
  );

  const checkInReport = useMemo(
    () =>
      buildCheckInReport({
        sessionImpacts,
        desksDestroyed,
        elapsedMs: checkInElapsedMs,
        culpritLabel: getCulpritLabel(culprit),
      }),
    [sessionImpacts, desksDestroyed, checkInElapsedMs, culprit],
  );

  const letter = useMemo(
    () =>
      renderLetter({
        culprit,
        spice,
        bossName: localState.lastFields.bossName,
        yourName: localState.lastFields.yourName,
        lastDay: localState.lastFields.lastDay,
        customReason,
      }),
    [
      culprit,
      spice,
      localState.lastFields.bossName,
      localState.lastFields.yourName,
      localState.lastFields.lastDay,
      customReason,
    ],
  );

  const handleToggleSound = useCallback(() => {
    setLocalState((prev) => {
      const nextMuted = !prev.soundMuted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) {
        soundEngine.playChipToggle(true);
      }
      return { ...prev, soundMuted: nextMuted };
    });
  }, []);

  const handleToggleSurface = useCallback(() => {
    soundEngine.playChipToggle(true);
    setLocalState((prev) => ({
      ...prev,
      surfacePreference: (prev.surfacePreference ?? 'dark') === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const handleOpenCover = useCallback(() => {
    if (coverOpen) return;
    setCoverOpen(true);
    soundEngine.playGuardToggle(true);
  }, [coverOpen]);

  const handleCloseCover = useCallback(() => {
    if (!coverOpen) return;
    setCoverOpen(false);
    soundEngine.playGuardToggle(false);
  }, [coverOpen]);

  const deskHitsRef = useRef<number>(0);

  const clearAllPings = useCallback(() => {
    for (const timerId of pingTimersRef.current.values()) {
      window.clearTimeout(timerId);
    }
    pingTimersRef.current.clear();
    setActivePings([]);
  }, []);

  const handleDismissPing = useCallback((id: string) => {
    const timerId = pingTimersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      pingTimersRef.current.delete(id);
    }
    setActivePings((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handlePressQuit = useCallback(() => {
    const now = Date.now();
    if (firstImpactAtRef.current === null) {
      firstImpactAtRef.current = now;
    }

    const nextDeskHits = deskHitsRef.current + 1;
    deskHitsRef.current = nextDeskHits;
    const nextSessionImpacts = sessionImpactsRef.current + 1;
    sessionImpactsRef.current = nextSessionImpacts;

    soundEngine.playSlam(nextDeskHits, SHATTER_HITS);
    setDeskHits(nextDeskHits);
    if (nextDeskHits === SHATTER_HITS) {
      setDesksDestroyed((count) => count + 1);
    }
    setImpactSeq((seq) => seq + 1);
    setSessionImpacts(nextSessionImpacts);
    setLocalState((prev) => recordLocalPress(prev));

    if (!fired) {
      setFired(true);
    }

    // 20x milestone: Fake HR Quick Sync calendar ping
    const triggeredPing = getOfficePingForImpact(nextSessionImpacts);
    if (triggeredPing) {
      soundEngine.playOfficePing();
      setActivePings((prev) => {
        const filtered = prev.filter((p) => p.id !== triggeredPing.id);
        return [...filtered.slice(-2), triggeredPing];
      });
      const existingTimer = pingTimersRef.current.get(triggeredPing.id);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      const timeoutId = window.setTimeout(() => {
        pingTimersRef.current.delete(triggeredPing.id);
        setActivePings((prev) => prev.filter((p) => p.id !== triggeredPing.id));
      }, 7000);
      pingTimersRef.current.set(triggeredPing.id, timeoutId);
    }

    // 40x milestone: Break the QUIT button open, eject sealed envelope, open Level 4 letter -> Drawer
    if (nextSessionImpacts === AUTO_DRAFT_HITS && !autoDraftTriggeredRef.current) {
      autoDraftTriggeredRef.current = true;
      clearAllPings();
      setSpice(4);
      setAutoEscalatedAt40(true);
      setButtonBroken(true);

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        soundEngine.playAutoDraftReveal();
        if (milestoneTimerRef.current !== null) {
          window.clearTimeout(milestoneTimerRef.current);
        }
        milestoneTimerRef.current = window.setTimeout(() => {
          milestoneTimerRef.current = null;
          setDrawerOpen(true);
        }, 220);
      } else {
        const socketEl =
          document.getElementById('button-socket') ?? document.getElementById('quit-btn');
        if (socketEl) {
          const rect = socketEl.getBoundingClientRect();
          setEnvelopeOrigin({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          });
        } else {
          setEnvelopeOrigin(null);
        }
        setButtonBurstSeq((seq) => seq + 1);
        soundEngine.playButtonBreakAndLaunch();
        setEnvelopeRevealOpen(true);
      }
    }

    // 60x milestone: Open "Bro, you should talk to someone." + Friend Share Card modal
    if (nextSessionImpacts === CHECK_IN_MODAL_HITS && !checkInTriggeredRef.current) {
      checkInTriggeredRef.current = true;
      clearAllPings();
      setCheckInElapsedMs(Math.max(1000, now - firstImpactAtRef.current));
      soundEngine.playCheckInChime();
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
      milestoneTimerRef.current = window.setTimeout(() => {
        milestoneTimerRef.current = null;
        setCheckInOpen(true);
      }, 220);
    }

    if (now - lastGlobalPressAtRef.current >= PRESS_SOCKET_COOLDOWN_MS) {
      lastGlobalPressAtRef.current = now;
      setOptimisticQuitDelta((d) => d + 1);
      void realtimeClientRef.current?.sendPress(culprit);
    }
  }, [clearAllPings, culprit, fired]);

  const handleResetDesk = useCallback(() => {
    deskHitsRef.current = 0;
    setDeskHits(0);
    setImpactSeq(0);
    setButtonBroken(false);
    setButtonBurstSeq(0);
    soundEngine.playDeskReset();
  }, []);

  const handleEnvelopeHandoffStart = useCallback(() => {
    setDrawerOpen(true);
  }, []);

  const handleEnvelopeComplete = useCallback(() => {
    setEnvelopeRevealOpen(false);
  }, []);

  const handleEnvelopeSkip = useCallback(() => {
    setDrawerOpen(true);
    setEnvelopeRevealOpen(false);
  }, []);

  const handleOpenUnhingedFromCheckIn = useCallback(() => {
    setCheckInOpen(false);
    setSpice(4);
    setDrawerOpen(true);
  }, []);

  const handleResetDeskFromCheckIn = useCallback(() => {
    setCheckInOpen(false);
    handleResetDesk();
  }, [handleResetDesk]);

  const handleSelectCulprit = useCallback((next: CulpritId | null) => {
    soundEngine.playChipToggle(next !== null);
    setCulprit(next);
  }, []);

  const handleChangeSpice = useCallback((next: SpiceLevel) => {
    soundEngine.playSpiceSwitch(next);
    setSpice(next);
  }, []);

  const handleFieldChange = useCallback(
    (field: 'bossName' | 'yourName' | 'lastDay', value: string) => {
      setLocalState((prev) => ({
        ...prev,
        lastFields: {
          ...prev.lastFields,
          [field]: value,
        },
      }));
    },
    [],
  );

  const handleConfirmSent = useCallback(() => {
    if (localState.hasSentEmail) return;
    setLocalState((prev) => recordLocalSent(prev));
    setOptimisticSentDelta((d) => d + 1);
    void realtimeClientRef.current?.sendConfirmed(culprit, spice);
  }, [culprit, localState.hasSentEmail, spice]);

  return (
    <div
      id="app-stage"
      className={`app-stage ${surface === 'dark' ? 'surface-dark' : 'surface-light'} min-h-screen w-full select-none flex flex-col`}
      style={{
        backgroundColor: 'var(--paper)',
        color: 'var(--ink)',
      }}
    >
      <div className="w-full max-w-[960px] mx-auto flex-1 flex flex-col md:my-6 md:rounded-2xl md:border overflow-hidden"
           style={{
             backgroundColor: 'var(--paper)',
             borderColor: 'var(--rule)',
             boxShadow: 'var(--shadow)',
           }}>
        {/* Top Utility Hairline Bar */}
        <TopUtilityBar
          soundMuted={localState.soundMuted}
          onToggleSound={handleToggleSound}
          surface={surface}
          onToggleSurface={handleToggleSurface}
        />

        {/* HERO ZONE: Editorial Office Wall (Left) + Locked Overhead Desk Scene (Right) */}
        <main
          className="relative overflow-hidden border-b flex-1"
          style={{
            background: 'linear-gradient(180deg, var(--wall-top) 0%, var(--wall-bottom) 100%)',
            borderColor: 'var(--rule2)',
          }}
        >
          <div className="relative z-10 px-5 sm:px-8 py-6 sm:py-8">
            <section id="hero-grid" className="hero-grid gap-6 sm:gap-7 items-center">
              {/* BLOCK A: Editorial Title, Collision-Free 4:47 Analog Clock & Lede */}
              <div id="block-story" className="hero-block-story space-y-3 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <h1
                    id="hero-title"
                    className="font-ed-display font-bold tracking-[-0.03em] leading-[0.95] m-0"
                    style={{
                      fontSize: 'clamp(32px, 4.3vw, 50px)',
                      color: 'var(--ink)',
                    }}
                  >
                    The{' '}
                    <em className="not-italic" style={{ color: 'var(--accent)' }}>
                      Quit
                    </em>{' '}
                    Button
                  </h1>

                  <OfficeWallClock />
                </div>

                <p
                  className="text-sm sm:text-base leading-relaxed max-w-[33em] m-0"
                  style={{ color: 'var(--ink2)' }}
                >
                  Right now, thousands of people are sitting in a meeting that could have been an
                  email. Lift the guard, press the button, and get a resignation draft ready before
                  your next weekly 1-on-1.
                </p>

                <RepeatCallout callout={repeatCallout} />
              </div>

              {/* BLOCK B: Locked Scene 1 — Next to Keyboard (Overhead Office Desk) */}
              <OverheadDeskStage
                coverOpen={coverOpen}
                fired={fired}
                localImpacts={sessionImpacts}
                deskHits={deskHits}
                impactSeq={impactSeq}
                buttonBroken={buttonBroken}
                buttonBurstSeq={buttonBurstSeq}
                onOpenCover={handleOpenCover}
                onCloseCover={handleCloseCover}
                onPressQuit={handlePressQuit}
                onResetDesk={handleResetDesk}
              />

              {/* BLOCK C: Unboxed Two-Counter Irony + Quiet Live Signal Log */}
              <EditorialTelemetry
                wantToQuit24h={displayedQuit24h}
                actuallySentAllTime={displayedSentAllTime}
                activeUsers={realtime.activeUsers}
                lastSignalAt={realtime.lastSignalAt}
                recentEvents={realtime.recentEvents}
              />
            </section>
          </div>
        </main>

        {/* SECTION 2: Under-Desk Culprit Console */}
        <CulpritConsole
          selectedCulprit={culprit}
          onSelectCulprit={handleSelectCulprit}
          showPeekSpacer={fired && !drawerOpen}
        />

        {/* Quiet Editorial Footer */}
        <footer
          className="px-5 sm:px-8 py-3 border-t flex flex-wrap items-center justify-between gap-2 font-ed-mono text-xs"
          style={{
            backgroundColor: 'var(--paper)',
            borderColor: 'var(--rule2)',
            color: 'var(--ink3)',
          }}
        >
          <span>{SITE_URL}</span>
          <span>Zero accounts · Zero PII · Pure catharsis</span>
        </footer>
      </div>

      {/* Peekable Bottom Sheet + View 2 Drawer + View 3 4:5 Share Card Modal */}
      <ResignationDrawer
        fired={fired}
        drawerOpen={drawerOpen}
        onOpenDrawer={() => {
          clearAllPings();
          setDrawerOpen(true);
        }}
        onCloseDrawer={() => setDrawerOpen(false)}
        spice={spice}
        onChangeSpice={handleChangeSpice}
        culprit={culprit}
        bossName={localState.lastFields.bossName}
        yourName={localState.lastFields.yourName}
        lastDay={localState.lastFields.lastDay}
        customReason={customReason}
        onChangeBossName={(v) => handleFieldChange('bossName', v)}
        onChangeYourName={(v) => handleFieldChange('yourName', v)}
        onChangeLastDay={(v) => handleFieldChange('lastDay', v)}
        onChangeCustomReason={setCustomReason}
        letter={letter}
        wantToQuit24h={displayedQuit24h}
        hasSentEmail={localState.hasSentEmail}
        onConfirmSent={handleConfirmSent}
        autoEscalatedAt40={autoEscalatedAt40}
      />

      {/* Hidden 20x Fake Office Calendar Ping */}
      <OfficePingStack pings={activePings} onDismiss={handleDismissPing} />

      {/* Hidden 40x Envelope Fly-Out & 3D Opening Letter Choreography */}
      <EnvelopeRevealOverlay
        open={envelopeRevealOpen}
        origin={envelopeOrigin}
        letter={letter}
        culpritLabel={getCulpritLabel(culprit)}
        onHandoffStart={handleEnvelopeHandoffStart}
        onComplete={handleEnvelopeComplete}
        onSkip={handleEnvelopeSkip}
      />

      {/* Hidden 60x "Bro, you should talk to someone." + Friend Share Card Modal */}
      <CheckInModal
        open={checkInOpen}
        report={checkInReport}
        isDeskShattered={deskHits >= SHATTER_HITS}
        onClose={() => setCheckInOpen(false)}
        onOpenUnhingedDraft={handleOpenUnhingedFromCheckIn}
        onResetDesk={handleResetDeskFromCheckIn}
      />
    </div>
  );
}

export default App;
