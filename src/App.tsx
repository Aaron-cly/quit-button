import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CulpritConsole } from './components/CulpritConsole';
import { EditorialTelemetry } from './components/EditorialTelemetry';
import { OfficePingStack } from './components/OfficePingStack';
import { OfficeWallClock } from './components/OfficeWallClock';
import { OverheadDeskStage } from './components/OverheadDeskStage';
import { TopUtilityBar } from './components/TopUtilityBar';
import { PRESS_SOCKET_COOLDOWN_MS, SITE_URL } from './config';
import { getCulpritLabel } from './data/culprits';
import {
  type Locale,
  buildLocaleUrl,
  getMessages,
  readUrlLocaleOverride,
  readUrlPathLocaleOverride,
  resolveInitialLocale,
} from './i18n';
import { I18nProvider } from './i18n/context';
import { RealtimeClient, type RealtimeState } from './lib/realtime';
import { SHATTER_HITS } from './lib/deskPhysics';
import type { EnvelopeOrigin } from './lib/envelopeSequence';
import {
  AUTO_DRAFT_HITS,
  CHECK_IN_MODAL_HITS,
  REASON_MODAL_HITS,
  SMASH_CHECK_IN_MODAL_HITS,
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
  saveLocalState,
  syncUntouchedDefaultFields,
} from './lib/storage';
import type { CulpritId, SignalMilestone, SpiceLevel } from './types/protocol';

const loadResignationDrawer = () =>
  import('./components/ResignationDrawer').then((m) => ({ default: m.ResignationDrawer }));
const loadReasonModal = () =>
  import('./components/ReasonModal').then((m) => ({ default: m.ReasonModal }));
const loadEnvelopeRevealOverlay = () =>
  import('./components/EnvelopeRevealOverlay').then((m) => ({
    default: m.EnvelopeRevealOverlay,
  }));
const loadCheckInModal = () =>
  import('./components/CheckInModal').then((m) => ({ default: m.CheckInModal }));

const ResignationDrawer = lazy(loadResignationDrawer);
const ReasonModal = lazy(loadReasonModal);
const EnvelopeRevealOverlay = lazy(loadEnvelopeRevealOverlay);
const CheckInModal = lazy(loadCheckInModal);

const INITIAL_REALTIME: RealtimeState = {
  wantToQuit24h: 0,
  activeUsers: null,
  lastSignalAt: null,
  recentEvents: [],
  topCulprits: [],
  connected: false,
  transport: 'connecting',
};

export function App() {
  const [initialBoot] = useState<{ localState: LocalUserState; locale: Locale }>(() => {
    const now = new Date();
    const pathname = typeof window !== 'undefined' ? window.location.pathname : undefined;
    const fallbackLocale = resolveInitialLocale({ pathname });
    const loaded = loadLocalState(now, fallbackLocale);
    const resolvedLocale = resolveInitialLocale({
      pathname,
      savedPreference: loaded.localePreference,
    });
    soundEngine.setMuted(loaded.soundMuted);
    return {
      locale: resolvedLocale,
      localState: {
        ...loaded,
        lastFields: syncUntouchedDefaultFields(loaded.lastFields, resolvedLocale, now),
      },
    };
  });

  const [localState, setLocalState] = useState<LocalUserState>(initialBoot.localState);
  const [locale, setLocale] = useState<Locale>(initialBoot.locale);
  const t = useMemo(() => getMessages(locale), [locale]);
  const localeRef = useRef<Locale>(initialBoot.locale);

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  const [realtime, setRealtime] = useState<RealtimeState>(INITIAL_REALTIME);
  const [optimisticQuitDelta, setOptimisticQuitDelta] = useState(0);

  // Core interaction state machine
  const [coverOpen, setCoverOpen] = useState(false);
  const [fired, setFired] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sessionImpacts, setSessionImpacts] = useState(0);
  const [deskHits, setDeskHits] = useState(0);
  const [desksDestroyed, setDesksDestroyed] = useState(0);
  const [impactSeq, setImpactSeq] = useState(0);

  // Escalation state (10x reason modal, 20x ping, 40x button break + envelope reveal, 60x check-in card)
  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [activePings, setActivePings] = useState<OfficePing[]>([]);
  const [autoEscalatedAt40, setAutoEscalatedAt40] = useState(false);
  const [buttonBroken, setButtonBroken] = useState(false);
  const [buttonBurstSeq, setButtonBurstSeq] = useState(0);
  const [envelopeRevealOpen, setEnvelopeRevealOpen] = useState(false);
  const [envelopeOrigin, setEnvelopeOrigin] = useState<EnvelopeOrigin | null>(null);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInFromSmash, setCheckInFromSmash] = useState(false);
  const [checkInElapsedMs, setCheckInElapsedMs] = useState(1000);
  const [firstImpactAtMs, setFirstImpactAtMs] = useState<number | null>(null);
  const [smashFinishedElapsedMs, setSmashFinishedElapsedMs] = useState<number | null>(null);

  // Resignation draft controls
  const [culprit, setCulprit] = useState<CulpritId | null>(null);
  const [spice, setSpice] = useState<SpiceLevel>(1);

  const realtimeClientRef = useRef<RealtimeClient | null>(null);
  const lastGlobalPressAtRef = useRef<number>(0);
  const hasGlobalPressRef = useRef<boolean>(false);
  const deskShatterEnrichedRef = useRef<boolean>(false);
  const sessionImpactsRef = useRef<number>(0);
  const firstImpactAtRef = useRef<number | null>(null);
  const reasonModalTriggeredRef = useRef<boolean>(false);
  const reasonModalTimerRef = useRef<number | null>(null);
  const autoDraftTriggeredRef = useRef<boolean>(false);
  const checkInTriggeredRef = useRef<boolean>(false);
  const smashCheckInTriggeredRef = useRef<boolean>(false);
  const smashModeRef = useRef<boolean>(Boolean(localState.smashMode));
  const drawerOpenRef = useRef<boolean>(false);
  const envelopeRevealOpenRef = useRef<boolean>(false);
  const checkInOpenRef = useRef<boolean>(false);
  const pingTimersRef = useRef<Map<string, number>>(new Map());
  const milestoneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
    envelopeRevealOpenRef.current = envelopeRevealOpen;
    checkInOpenRef.current = checkInOpen;
  }, [drawerOpen, envelopeRevealOpen, checkInOpen]);

  // Inform RealtimeClient when ReasonModal opens/closes so Option A flush timer waits cleanly
  useEffect(() => {
    realtimeClientRef.current?.setReasonModalOpen(reasonModalOpen);
  }, [reasonModalOpen]);

  const surface: SurfaceMode = localState.surfacePreference ?? 'dark';
  const smashMode = Boolean(localState.smashMode);
  const suppressPeek = smashMode && sessionImpacts < SMASH_CHECK_IN_MODAL_HITS;

  useEffect(() => {
    smashModeRef.current = smashMode;
  }, [smashMode]);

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

  // Connect WebSocket + delayed HTTP fallback realtime hub
  useEffect(() => {
    const client = new RealtimeClient({
      onState: (nextState) => {
        setRealtime(nextState);
        // Preserve local +1 optimistic counter while Option A press is still buffered locally
        if (!client.hasPendingPress()) {
          setOptimisticQuitDelta(0);
        }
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
      if (reasonModalTimerRef.current !== null) {
        window.clearTimeout(reasonModalTimerRef.current);
      }
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
      }
    };
  }, []);

  const displayedQuit24h = realtime.wantToQuit24h + optimisticQuitDelta;

  const repeatCallout = useMemo(
    () => getRepeatCallout(localState, sessionImpacts, locale),
    [localState, sessionImpacts, locale],
  );

  const checkInReport = useMemo(
    () =>
      buildCheckInReport({
        sessionImpacts,
        desksDestroyed,
        elapsedMs: checkInElapsedMs,
        culpritLabel: getCulpritLabel(culprit, locale),
        smashMode: checkInFromSmash,
        locale,
      }),
    [sessionImpacts, desksDestroyed, checkInElapsedMs, culprit, checkInFromSmash, locale],
  );

  const applyLocaleState = useCallback((nextLocale: Locale) => {
    localeRef.current = nextLocale;
    setLocale(nextLocale);
    setLocalState((prev) => ({
      ...prev,
      localePreference: nextLocale,
      lastFields: syncUntouchedDefaultFields(prev.lastFields, nextLocale),
    }));
    setActivePings((prev) =>
      prev.map((ping) => getOfficePingForImpact(ping.triggerHits, nextLocale) ?? ping),
    );
  }, []);

  // Normalize `/` or legacy `?lang=` (and non-canonical casing in Vite dev) without adding a Back entry
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canonicalUrl = buildLocaleUrl(
      initialBoot.locale,
      window.location.search,
      window.location.hash,
    );
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentUrl !== canonicalUrl) {
      window.history.replaceState(null, '', canonicalUrl);
    }
  }, [initialBoot.locale]);

  // Keep UI locale synchronized on browser Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const nextLocale =
        readUrlPathLocaleOverride(window.location.pathname) ??
        readUrlLocaleOverride(window.location.search) ??
        initialBoot.locale;
      applyLocaleState(nextLocale);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyLocaleState, initialBoot.locale]);

  const handleChangeLocale = useCallback(
    (nextLocale: Locale) => {
      soundEngine.playChipToggle(true);
      applyLocaleState(nextLocale);
      if (typeof window !== 'undefined') {
        const nextUrl = buildLocaleUrl(
          nextLocale,
          window.location.search,
          window.location.hash,
        );
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        if (currentUrl !== nextUrl) {
          window.history.pushState(null, '', nextUrl);
        }
      }
    },
    [applyLocaleState],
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

  const handleToggleSmashMode = useCallback(() => {
    const nextSmashMode = !smashModeRef.current;
    smashModeRef.current = nextSmashMode;
    soundEngine.playChipToggle(nextSmashMode);

    if (nextSmashMode && sessionImpactsRef.current < SMASH_CHECK_IN_MODAL_HITS) {
      if (reasonModalTimerRef.current !== null) {
        window.clearTimeout(reasonModalTimerRef.current);
        reasonModalTimerRef.current = null;
      }
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
        milestoneTimerRef.current = null;
      }
      setReasonModalOpen(false);
      clearAllPings();
    }

    setLocalState((prev) => ({
      ...prev,
      smashMode: nextSmashMode,
    }));
  }, [clearAllPings]);

  const handleDismissPing = useCallback((id: string) => {
    const timerId = pingTimersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      pingTimersRef.current.delete(id);
    }
    setActivePings((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handlePressQuit = useCallback(() => {
    if (checkInOpenRef.current) return;

    const now = Date.now();
    if (firstImpactAtRef.current === null) {
      firstImpactAtRef.current = now;
      setFirstImpactAtMs(now);
    }

    const nextDeskHits = deskHitsRef.current + 1;
    deskHitsRef.current = nextDeskHits;
    const nextSessionImpacts = sessionImpactsRef.current + 1;
    sessionImpactsRef.current = nextSessionImpacts;

    soundEngine.playSlam(nextDeskHits, SHATTER_HITS);
    setDeskHits(nextDeskHits);
    let milestoneToEnrich: SignalMilestone | null = null;
    if (nextDeskHits === SHATTER_HITS) {
      setDesksDestroyed((count) => count + 1);
      if (!deskShatterEnrichedRef.current) {
        deskShatterEnrichedRef.current = true;
        milestoneToEnrich = 'desk-shattered';
      }
    }
    setImpactSeq((seq) => seq + 1);
    setSessionImpacts(nextSessionImpacts);
    setLocalState((prev) => recordLocalPress(prev));

    if (!fired) {
      setFired(true);
    }

    // Background prefetch lazy overlays right before they trigger (0 bytes on cold load)
    if (!smashModeRef.current && nextSessionImpacts === REASON_MODAL_HITS - 2) {
      void loadReasonModal();
    } else if (!smashModeRef.current && nextSessionImpacts === AUTO_DRAFT_HITS - 3) {
      void loadEnvelopeRevealOverlay();
    } else if (
      (!smashModeRef.current && nextSessionImpacts === CHECK_IN_MODAL_HITS - 3) ||
      (smashModeRef.current && nextSessionImpacts === SMASH_CHECK_IN_MODAL_HITS - 3)
    ) {
      void loadCheckInModal();
    }

    // Normal mode 10x milestone: After the desk shatter animation settles, prompt for a reason to quit
    if (
      !smashModeRef.current &&
      nextSessionImpacts === REASON_MODAL_HITS &&
      !reasonModalTriggeredRef.current
    ) {
      reasonModalTriggeredRef.current = true;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const delayMs = prefersReducedMotion ? 220 : 650;

      if (reasonModalTimerRef.current !== null) {
        window.clearTimeout(reasonModalTimerRef.current);
      }
      reasonModalTimerRef.current = window.setTimeout(() => {
        reasonModalTimerRef.current = null;
        if (
          smashModeRef.current ||
          drawerOpenRef.current ||
          envelopeRevealOpenRef.current ||
          checkInOpenRef.current
        ) {
          return;
        }
        soundEngine.playReasonPrompt();
        setReasonModalOpen(true);
      }, delayMs);
    }

    // Normal mode 20x milestone: Fake HR Quick Sync calendar ping
    const triggeredPing = smashModeRef.current
      ? null
      : getOfficePingForImpact(nextSessionImpacts, localeRef.current);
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

    // Normal mode 40x milestone: Break the QUIT button open, eject sealed envelope, open Level 4 letter -> Drawer
    if (
      !smashModeRef.current &&
      nextSessionImpacts === AUTO_DRAFT_HITS &&
      !autoDraftTriggeredRef.current
    ) {
      autoDraftTriggeredRef.current = true;
      if (reasonModalTimerRef.current !== null) {
        window.clearTimeout(reasonModalTimerRef.current);
        reasonModalTimerRef.current = null;
      }
      setReasonModalOpen(false);
      clearAllPings();
      setSpice(4);
      setAutoEscalatedAt40(true);
      setButtonBroken(true);
      milestoneToEnrich = 'button-broken';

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

    // Normal mode 60x milestone: Open "Bro, you should talk to someone." + Friend Share Card modal immediately
    if (
      !smashModeRef.current &&
      nextSessionImpacts === CHECK_IN_MODAL_HITS &&
      !checkInTriggeredRef.current
    ) {
      checkInTriggeredRef.current = true;
      checkInOpenRef.current = true;
      if (reasonModalTimerRef.current !== null) {
        window.clearTimeout(reasonModalTimerRef.current);
        reasonModalTimerRef.current = null;
      }
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
        milestoneTimerRef.current = null;
      }
      setReasonModalOpen(false);
      clearAllPings();
      setCheckInFromSmash(false);
      setCheckInElapsedMs(Math.max(1000, now - firstImpactAtRef.current));
      soundEngine.playCheckInChime();
      setCheckInOpen(true);
    }

    // Smash mode 100x milestone: Silent until 100x, then pop the Friend Share Card modal immediately
    if (
      smashModeRef.current &&
      nextSessionImpacts === SMASH_CHECK_IN_MODAL_HITS &&
      !smashCheckInTriggeredRef.current
    ) {
      smashCheckInTriggeredRef.current = true;
      checkInOpenRef.current = true;
      if (reasonModalTimerRef.current !== null) {
        window.clearTimeout(reasonModalTimerRef.current);
        reasonModalTimerRef.current = null;
      }
      if (milestoneTimerRef.current !== null) {
        window.clearTimeout(milestoneTimerRef.current);
        milestoneTimerRef.current = null;
      }
      setReasonModalOpen(false);
      clearAllPings();
      const smashElapsedMs = Math.max(100, now - firstImpactAtRef.current);
      setCheckInFromSmash(true);
      setCheckInElapsedMs(smashElapsedMs);
      setSmashFinishedElapsedMs(smashElapsedMs);
      soundEngine.playCheckInChime();
      setCheckInOpen(true);
    }

    if (now - lastGlobalPressAtRef.current >= PRESS_SOCKET_COOLDOWN_MS) {
      lastGlobalPressAtRef.current = now;
      hasGlobalPressRef.current = true;
      setOptimisticQuitDelta((d) => d + 1);
      realtimeClientRef.current?.queuePress(culprit, milestoneToEnrich);
    } else {
      realtimeClientRef.current?.recordClickActivity();
      if (milestoneToEnrich && hasGlobalPressRef.current) {
        realtimeClientRef.current?.queueMilestone(milestoneToEnrich);
      }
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

  const handleCloseCheckIn = useCallback(() => {
    checkInOpenRef.current = false;
    setCheckInOpen(false);
  }, []);

  const handleOpenUnhingedFromCheckIn = useCallback(() => {
    checkInOpenRef.current = false;
    setCheckInOpen(false);
    setSpice(4);
    setDrawerOpen(true);
  }, []);

  const handleResetDeskFromCheckIn = useCallback(() => {
    checkInOpenRef.current = false;
    setCheckInOpen(false);
    handleResetDesk();
  }, [handleResetDesk]);

  const handleSelectCulprit = useCallback((next: CulpritId | null) => {
    soundEngine.playChipToggle(next !== null);
    setCulprit(next);
    if (next !== null && hasGlobalPressRef.current) {
      realtimeClientRef.current?.queueCulprit(next);
    }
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

  return (
    <I18nProvider locale={locale} onChangeLocale={handleChangeLocale}>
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
        {/* HERO ZONE: Editorial Office Wall (Left) + Locked Overhead Desk Scene (Right) */}
        <main
          className="relative overflow-hidden border-b flex-1"
          style={{
            background: 'linear-gradient(180deg, var(--wall-top) 0%, var(--wall-bottom) 100%)',
            borderColor: 'var(--rule2)',
          }}
        >
          {/* Top-Right Utility Pill */}
          <TopUtilityBar
            soundMuted={localState.soundMuted}
            onToggleSound={handleToggleSound}
            surface={surface}
            onToggleSurface={handleToggleSurface}
            smashMode={smashMode}
            onToggleSmashMode={handleToggleSmashMode}
          />

          <div className="relative z-10 px-5 sm:px-8 pt-2.5 sm:pt-3 pb-6 sm:pb-8">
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
                    {t.hero.titlePrefix}
                    <em className="not-italic" style={{ color: 'var(--accent)' }}>
                      {t.hero.titleAccent}
                    </em>
                    {t.hero.titleSuffix}
                  </h1>

                  <OfficeWallClock />
                </div>

                <p
                  className="text-sm sm:text-base leading-relaxed max-w-[33em] m-0"
                  style={{ color: 'var(--ink2)' }}
                >
                  {t.hero.lede}
                </p>
              </div>

              {/* BLOCK B: Locked Scene 1 — Next to Keyboard (Overhead Office Desk) */}
              <OverheadDeskStage
                coverOpen={coverOpen}
                fired={fired}
                localImpacts={sessionImpacts}
                deskHits={deskHits}
                impactSeq={impactSeq}
                smashMode={smashMode}
                smashTargetHits={SMASH_CHECK_IN_MODAL_HITS}
                smashStartAtMs={firstImpactAtMs}
                smashFinishedElapsedMs={smashFinishedElapsedMs}
                buttonBroken={buttonBroken}
                buttonBurstSeq={buttonBurstSeq}
                repeatCallout={repeatCallout}
                onOpenCover={handleOpenCover}
                onCloseCover={handleCloseCover}
                onPressQuit={handlePressQuit}
                onResetDesk={handleResetDesk}
              />

              {/* BLOCK C: Rolling 24h Counter + Top Reasons + Live Dispatch Log */}
              <EditorialTelemetry
                wantToQuit24h={displayedQuit24h}
                activeUsers={realtime.activeUsers}
                lastSignalAt={realtime.lastSignalAt}
                recentEvents={realtime.recentEvents}
                topCulprits={realtime.topCulprits}
                selectedCulprit={culprit}
              />
            </section>
          </div>
        </main>

        {/* SECTION 2: Under-Desk Culprit Console */}
        <CulpritConsole
          selectedCulprit={culprit}
          onSelectCulprit={handleSelectCulprit}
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
          <span>{t.hero.footerTagline}</span>
        </footer>
      </div>

      {fired && !drawerOpen && !suppressPeek && (
        <div id="peek-spacer" className="h-14 shrink-0" aria-hidden="true" />
      )}

      {/* Peekable Bottom Sheet + View 2 Drawer + View 3 4:5 Share Card Modal (lazy-loaded on first press) */}
      {(fired || drawerOpen) && (
        <Suspense fallback={null}>
          <ResignationDrawer
            fired={fired}
            drawerOpen={drawerOpen}
            onOpenDrawer={() => {
              if (reasonModalTimerRef.current !== null) {
                window.clearTimeout(reasonModalTimerRef.current);
                reasonModalTimerRef.current = null;
              }
              setReasonModalOpen(false);
              clearAllPings();
              realtimeClientRef.current?.flushPending();
              setDrawerOpen(true);
            }}
            onCloseDrawer={() => setDrawerOpen(false)}
            spice={spice}
            onChangeSpice={handleChangeSpice}
            culprit={culprit}
            onSelectCulprit={handleSelectCulprit}
            bossName={localState.lastFields.bossName}
            yourName={localState.lastFields.yourName}
            lastDay={localState.lastFields.lastDay}
            onChangeBossName={(v) => handleFieldChange('bossName', v)}
            onChangeYourName={(v) => handleFieldChange('yourName', v)}
            onChangeLastDay={(v) => handleFieldChange('lastDay', v)}
            wantToQuit24h={displayedQuit24h}
            autoEscalatedAt40={autoEscalatedAt40}
            suppressPeek={suppressPeek}
          />
        </Suspense>
      )}

      {/* 10x Desk-Shatter Reason Selector Modal (lazy-loaded) */}
      {reasonModalOpen && (
        <Suspense fallback={null}>
          <ReasonModal
            open={reasonModalOpen}
            selectedCulprit={culprit}
            onSelectCulprit={handleSelectCulprit}
            onClose={() => setReasonModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Hidden 20x Fake Office Calendar Ping */}
      <OfficePingStack pings={activePings} onDismiss={handleDismissPing} />

      {/* Hidden 40x Envelope Fly-Out & 3D Opening Letter Choreography (lazy-loaded) */}
      {envelopeRevealOpen && (
        <Suspense fallback={null}>
          <EnvelopeRevealOverlay
            open={envelopeRevealOpen}
            origin={envelopeOrigin}
            culprit={culprit}
            spice={spice}
            bossName={localState.lastFields.bossName}
            yourName={localState.lastFields.yourName}
            lastDay={localState.lastFields.lastDay}
            culpritLabel={getCulpritLabel(culprit, locale)}
            onHandoffStart={handleEnvelopeHandoffStart}
            onComplete={handleEnvelopeComplete}
            onSkip={handleEnvelopeSkip}
          />
        </Suspense>
      )}

      {/* Hidden 60x / Smash 100x "Bro, you should talk to someone." + Friend Share Card Modal (lazy-loaded) */}
      {checkInOpen && (
        <Suspense fallback={null}>
          <CheckInModal
            open={checkInOpen}
            report={checkInReport}
            isDeskShattered={deskHits >= SHATTER_HITS}
            smashMode={checkInFromSmash}
            onClose={handleCloseCheckIn}
            onOpenUnhingedDraft={handleOpenUnhingedFromCheckIn}
            onResetDesk={handleResetDeskFromCheckIn}
          />
        </Suspense>
      )}
      </div>
    </I18nProvider>
  );
}

export default App;
