import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CulpritConsole } from './components/CulpritConsole';
import { EditorialTelemetry } from './components/EditorialTelemetry';
import { OfficeWallClock } from './components/OfficeWallClock';
import { OverheadDeskStage } from './components/OverheadDeskStage';
import { RepeatCallout } from './components/RepeatCallout';
import { ResignationDrawer } from './components/ResignationDrawer';
import { TopUtilityBar } from './components/TopUtilityBar';
import { PRESS_SOCKET_COOLDOWN_MS, SITE_URL } from './config';
import { renderLetter } from './data/templates';
import { RealtimeClient, type RealtimeState } from './lib/realtime';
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
  const [impactSeq, setImpactSeq] = useState(0);

  // Resignation draft controls
  const [culprit, setCulprit] = useState<CulpritId | null>(null);
  const [spice, setSpice] = useState<SpiceLevel>(1);
  const [customReason, setCustomReason] = useState('');

  const realtimeClientRef = useRef<RealtimeClient | null>(null);
  const lastGlobalPressAtRef = useRef<number>(0);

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

  const displayedQuit24h = realtime.wantToQuit24h + optimisticQuitDelta;
  const displayedSentAllTime = realtime.actuallySentAllTime + optimisticSentDelta;

  const repeatCallout = useMemo(
    () => getRepeatCallout(localState, sessionImpacts),
    [localState, sessionImpacts],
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

  const handlePressQuit = useCallback(() => {
    soundEngine.playSlam();
    setImpactSeq((seq) => seq + 1);
    setSessionImpacts((count) => count + 1);
    setLocalState((prev) => recordLocalPress(prev));

    if (!fired) {
      setFired(true);
    }

    const now = Date.now();
    if (now - lastGlobalPressAtRef.current >= PRESS_SOCKET_COOLDOWN_MS) {
      lastGlobalPressAtRef.current = now;
      setOptimisticQuitDelta((d) => d + 1);
      void realtimeClientRef.current?.sendPress(culprit);
    }
  }, [culprit, fired]);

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
                  Friday&apos;s emotional amnesia kicks in.
                </p>

                <RepeatCallout callout={repeatCallout} />
              </div>

              {/* BLOCK B: Locked Scene 1 — Next to Keyboard (Overhead Office Desk) */}
              <OverheadDeskStage
                coverOpen={coverOpen}
                fired={fired}
                localImpacts={sessionImpacts}
                impactSeq={impactSeq}
                onOpenCover={handleOpenCover}
                onCloseCover={handleCloseCover}
                onPressQuit={handlePressQuit}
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
        onOpenDrawer={() => setDrawerOpen(true)}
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
      />
    </div>
  );
}

export default App;
