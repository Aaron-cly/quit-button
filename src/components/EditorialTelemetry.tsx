import { useEffect, useMemo, useRef, useState } from 'react';
import { PRESENCE_THRESHOLD } from '../config';
import { getCulpritLabel } from '../data/culprits';
import { type Locale, type Messages, localizeLocation } from '../i18n';
import { useI18n } from '../i18n/context';
import {
  type FeedRow,
  buildFeedRows,
  computeTopCulpritShares,
  formatQuotedCulprit,
} from '../lib/eventFeed';
import {
  type LiveCounterState,
  type RetargetResult,
  bumpLiveCounter,
  createLiveCounterState,
  retargetLiveCounter,
  sampleLiveCounter,
} from '../lib/liveCounter';
import type { CulpritId, CulpritTally, TickerEvent } from '../types/protocol';

interface EditorialTelemetryProps {
  wantToQuit24h: number;
  allTimePresses: number;
  localQuitSeq?: number;
  localHitSeq?: number;
  hydrated?: boolean;
  activeUsers: number | null;
  lastSignalAt: number | null;
  recentEvents: TickerEvent[];
  topCulprits: CulpritTally[];
  selectedCulprit: CulpritId | null;
}

function formatRelativeTime(ts: number, now: number, t: Messages): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 45) return t.telemetry.relJustNow;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t.telemetry.relMinutesAgo(diffMin);
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return t.telemetry.relHoursAgo(diffHr);
  const diffDays = Math.floor(diffHr / 24);
  return t.telemetry.relDaysAgo(diffDays);
}

function renderRowDetail(row: FeedRow, locale: Locale, t: Messages): string {
  const culpritLabel = getCulpritLabel(row.culprit, locale);
  const quoted = culpritLabel ? formatQuotedCulprit(culpritLabel, locale) : null;

  if (row.milestone === 'button-resigned-300') {
    const base =
      row.count > 1
        ? t.telemetry.detailButtonResigned300Multi(row.count)
        : t.telemetry.detailButtonResigned300Single;
    return quoted ? `${base} — ${quoted}` : base;
  }

  if (row.milestone === 'rage-pressed-100') {
    const base =
      row.count > 1
        ? t.telemetry.detailRagePressed100Multi(row.count)
        : t.telemetry.detailRagePressed100Single;
    return quoted ? `${base} — ${quoted}` : base;
  }

  if (row.milestone === 'button-broken') {
    const base =
      row.count > 1
        ? t.telemetry.detailButtonBrokenMulti(row.count)
        : t.telemetry.detailButtonBrokenSingle;
    return quoted ? `${base} — ${quoted}` : base;
  }

  if (row.milestone === 'desk-shattered') {
    const base =
      row.count > 1
        ? t.telemetry.detailDeskShatteredMulti(row.count)
        : t.telemetry.detailDeskShatteredSingle;
    return quoted ? `${base} — ${quoted}` : base;
  }

  if (quoted) {
    return row.count > 1 ? `${row.count}× ${quoted}` : quoted;
  }

  return row.count > 1 ? t.telemetry.detailPressMulti(row.count) : t.telemetry.detailPressSingle;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function useLiveCounter(
  target: number,
  options: { instantSeq: number; hydrated: boolean },
): number {
  const { instantSeq, hydrated } = options;
  const normalizedTarget = Number.isFinite(target) ? Math.max(0, Math.floor(target)) : 0;
  const [displayed, setDisplayed] = useState(normalizedTarget);
  const displayedRef = useRef(normalizedTarget);
  const animRef = useRef<LiveCounterState>(createLiveCounterState(normalizedTarget));
  const rafRef = useRef<number | null>(null);
  const prevHydratedRef = useRef(hydrated);
  const prevInstantSeqRef = useRef(instantSeq);

  useEffect(() => {
    const now = nowMs();
    const justHydrated = !prevHydratedRef.current && hydrated;
    prevHydratedRef.current = hydrated;

    const instantDelta = Math.max(0, instantSeq - prevInstantSeqRef.current);
    prevInstantSeqRef.current = instantSeq;

    let res: RetargetResult;
    if (justHydrated) {
      res = {
        state: {
          from: normalizedTarget,
          to: normalizedTarget,
          startMs: now,
          durationMs: 0,
        },
        displayed: normalizedTarget,
        animating: false,
      };
    } else {
      let currentState = animRef.current;
      if (instantDelta > 0) {
        currentState = bumpLiveCounter(currentState, instantDelta, now).state;
      }
      res = retargetLiveCounter(currentState, normalizedTarget, now, {
        reducedMotion: prefersReducedMotion(),
      });
    }

    animRef.current = res.state;

    if (res.displayed !== displayedRef.current) {
      displayedRef.current = res.displayed;
      setDisplayed(res.displayed);
    }

    if (!res.animating) {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    if (rafRef.current !== null) {
      return;
    }

    const step = () => {
      const sample = sampleLiveCounter(animRef.current, nowMs());
      if (sample.value !== displayedRef.current) {
        displayedRef.current = sample.value;
        setDisplayed(sample.value);
      }

      if (sample.done) {
        rafRef.current = null;
        return;
      }

      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [normalizedTarget, instantSeq, hydrated]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  return displayed;
}

interface ActiveUsersCounterProps {
  activeUsers: number;
  hydrated: boolean;
  label: string;
  valueClassName: string;
  labelClassName: string;
}

function ActiveUsersCounter({
  activeUsers,
  hydrated,
  label,
  valueClassName,
  labelClassName,
}: ActiveUsersCounterProps) {
  const animatedActiveUsers = useLiveCounter(activeUsers, {
    instantSeq: 0,
    hydrated,
  });

  return (
    <div className="flex flex-col min-w-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <span
          className="w-2 h-2 rounded-full shrink-0 dot-pulse"
          style={{ backgroundColor: 'var(--good)' }}
          aria-hidden="true"
        />
        <strong
          id="counter-active-users"
          className={valueClassName}
          style={{ color: 'var(--good)' }}
        >
          {animatedActiveUsers.toLocaleString('en-US')}
        </strong>
      </div>
      <span className={labelClassName} style={{ color: 'var(--ink3)' }}>
        {label}
      </span>
    </div>
  );
}

interface TelemetryCountersProps {
  wantToQuit24h: number;
  allTimePresses: number;
  activeUsers: number | null;
  localQuitSeq: number;
  localHitSeq: number;
  hydrated: boolean;
  wantToQuit24hLabel: string;
  allTimePressesLabel: string;
  activeUsersLabel: string;
}

function TelemetryCounters({
  wantToQuit24h,
  allTimePresses,
  activeUsers,
  localQuitSeq,
  localHitSeq,
  hydrated,
  wantToQuit24hLabel,
  allTimePressesLabel,
  activeUsersLabel,
}: TelemetryCountersProps) {
  const targetAllTime = Math.max(allTimePresses, wantToQuit24h);
  const animatedQuit = useLiveCounter(wantToQuit24h, {
    instantSeq: localQuitSeq,
    hydrated,
  });
  const animatedAllTime = Math.max(
    useLiveCounter(targetAllTime, {
      instantSeq: localHitSeq,
      hydrated,
    }),
    animatedQuit,
  );
  const showActiveUsers = activeUsers !== null && activeUsers >= PRESENCE_THRESHOLD;
  const valueClassName = showActiveUsers
    ? 'font-ed-display text-[26px] sm:text-3xl md:text-[26px] lg:text-3xl font-semibold leading-none tabular-nums'
    : 'font-ed-display text-3xl sm:text-4xl font-semibold leading-none tabular-nums';
  const labelClassName = showActiveUsers
    ? 'text-[11px] sm:text-xs leading-snug mt-1.5'
    : 'text-xs sm:text-sm mt-1.5';

  return (
    <div
      className={
        showActiveUsers
          ? 'grid grid-cols-3 gap-x-3 sm:gap-x-5 md:gap-x-4 lg:gap-x-6 gap-y-2 pt-1'
          : 'grid grid-cols-2 gap-x-5 sm:flex sm:flex-wrap sm:gap-x-10 gap-y-3 pt-1'
      }
    >
      <div className="flex flex-col min-w-0">
        <strong
          id="counter-quit"
          className={valueClassName}
          style={{ color: animatedQuit > 0 ? 'var(--ink)' : 'var(--ink2)' }}
        >
          {animatedQuit.toLocaleString('en-US')}
        </strong>
        <span className={labelClassName} style={{ color: 'var(--ink3)' }}>
          {wantToQuit24hLabel}
        </span>
      </div>

      <div className="flex flex-col min-w-0">
        <strong
          id="counter-all-time"
          className={valueClassName}
          style={{ color: 'var(--ink)' }}
        >
          {animatedAllTime.toLocaleString('en-US')}
        </strong>
        <span className={labelClassName} style={{ color: 'var(--ink3)' }}>
          {allTimePressesLabel}
        </span>
      </div>

      {showActiveUsers && (
        <ActiveUsersCounter
          activeUsers={activeUsers}
          hydrated={hydrated}
          label={activeUsersLabel}
          valueClassName={valueClassName}
          labelClassName={labelClassName}
        />
      )}
    </div>
  );
}

export function EditorialTelemetry({
  wantToQuit24h,
  allTimePresses,
  localQuitSeq = 0,
  localHitSeq = 0,
  hydrated = true,
  activeUsers,
  lastSignalAt,
  recentEvents,
  topCulprits,
  selectedCulprit,
}: EditorialTelemetryProps) {
  const { locale, t } = useI18n();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const isOnline = activeUsers !== null && activeUsers >= PRESENCE_THRESHOLD;
  const hasAnyPresses = allTimePresses > 0 || wantToQuit24h > 0;
  const visibleRows = useMemo(() => buildFeedRows(recentEvents, 3), [recentEvents]);
  const topReasons = useMemo(
    () => computeTopCulpritShares(topCulprits, 3, locale),
    [topCulprits, locale],
  );

  let presenceLabel: string;
  if (isOnline) {
    presenceLabel = t.telemetry.presenceOnline(activeUsers.toLocaleString('en-US'));
  } else if (lastSignalAt !== null) {
    const rel = formatRelativeTime(lastSignalAt, now, t);
    presenceLabel =
      rel === t.telemetry.relJustNow ? t.telemetry.presenceJustNow : t.telemetry.presenceRecent(rel);
  } else {
    presenceLabel = t.telemetry.presenceStandingBy;
  }

  return (
    <div id="block-telemetry" className="hero-block-telemetry space-y-4 min-w-0">
      {/* Unboxed Rolling 24h, All-Time & Active Users Counters (quiet cold-start before first real press) */}
      {hasAnyPresses ? (
        <TelemetryCounters
          wantToQuit24h={wantToQuit24h}
          allTimePresses={allTimePresses}
          activeUsers={activeUsers}
          localQuitSeq={localQuitSeq}
          localHitSeq={localHitSeq}
          hydrated={hydrated}
          wantToQuit24hLabel={t.telemetry.wantToQuit24hLabel}
          allTimePressesLabel={t.telemetry.allTimePressesLabel}
          activeUsersLabel={t.telemetry.activeUsersLabel}
        />
      ) : (
        <div id="telemetry-cold-start" className="pt-1 space-y-1">
          <strong
            className="block font-ed-display text-2xl sm:text-3xl font-semibold leading-tight"
            style={{ color: 'var(--ink)' }}
          >
            {t.telemetry.coldStartHeading}
          </strong>
          <span className="block text-xs sm:text-sm" style={{ color: 'var(--ink3)' }}>
            {t.telemetry.coldStartSub}
          </span>
        </div>
      )}

      {/* Compact Rolling 24h Top Reasons */}
      {topReasons.items.length > 0 ? (
        <div
          id="top-reasons"
          className="pt-3 border-t space-y-2 min-w-0"
          style={{ borderColor: 'var(--rule2)' }}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-ed-mono uppercase tracking-[0.06em]">
            <span style={{ color: 'var(--ink2)' }}>{t.telemetry.topReasonsHeading}</span>
            <span className="shrink-0 tabular-nums" style={{ color: 'var(--ink3)' }}>
              {t.telemetry.topReasonsTagged(topReasons.totalTagged.toLocaleString('en-US'))}
            </span>
          </div>

          <ul className="m-0 p-0 list-none space-y-1.5">
            {topReasons.items.map((item) => {
              const isSelected = selectedCulprit === item.culprit;
              return (
                <li key={item.culprit} className="space-y-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2 text-xs min-w-0">
                    <span
                      className={`truncate ${isSelected ? 'font-semibold' : ''}`}
                      style={{ color: isSelected ? 'var(--ink)' : 'var(--ink2)' }}
                    >
                      {item.label}
                    </span>
                    <span
                      className="shrink-0 font-ed-mono text-[11px] tabular-nums"
                      style={{ color: isSelected ? 'var(--accent)' : 'var(--ink3)' }}
                    >
                      {item.pct}%
                    </span>
                  </div>
                  <div
                    className="h-[3px] w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--rule2)' }}
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
                      style={{
                        width: `${Math.max(4, Math.min(100, item.pct))}%`,
                        backgroundColor: isSelected ? 'var(--accent)' : 'var(--stamp)',
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : wantToQuit24h > 0 ? (
        <div
          id="top-reasons-empty"
          className="pt-2.5 border-t text-[11px] font-ed-mono"
          style={{ borderColor: 'var(--rule2)', color: 'var(--ink3)' }}
        >
          {t.telemetry.topReasonsEmpty}
        </div>
      ) : null}

      {/* Honest Presence Indicator & Deduplicated Live Dispatch Log */}
      <div className="pt-3.5 border-t space-y-2 min-w-0" style={{ borderColor: 'var(--rule2)' }}>
        <div className="flex items-center gap-2 text-xs font-ed-mono">
          <span
            id="presence-dot"
            className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'dot-pulse' : ''}`}
            style={{ backgroundColor: isOnline ? 'var(--good)' : 'var(--stamp)' }}
          />
          <span id="presence-text" style={{ color: isOnline ? 'var(--good)' : 'var(--ink2)' }}>
            {presenceLabel}
          </span>
        </div>

        <ul id="event-log" className="m-0 p-0 list-none space-y-1.5 text-xs" aria-live="polite">
          {visibleRows.length === 0 ? (
            <li
              className="pl-2.5 border-l-2 py-0.5 leading-snug"
              style={{ borderColor: 'var(--rule)', color: 'var(--ink3)' }}
            >
              {t.telemetry.emptyLog}
            </li>
          ) : (
            visibleRows.map((row) => {
              const relTime = formatRelativeTime(row.ts, now, t);
              const detail = renderRowDetail(row, locale, t);
              const displayLocation = localizeLocation(row.location, locale);
              const hasMilestone = Boolean(row.milestone);

              const borderColor = row.live
                ? 'var(--accent)'
                : hasMilestone
                  ? 'var(--stamp)'
                  : 'var(--rule)';

              const cityColor = row.live || hasMilestone ? 'var(--ink)' : 'var(--ink2)';

              const detailColor = row.live ? 'var(--ink)' : 'var(--ink3)';

              return (
                <li
                  key={row.key}
                  className="flex items-baseline justify-between gap-2.5 pl-2.5 border-l-2 py-0.5 min-w-0"
                  style={{ borderColor }}
                >
                  <span className="min-w-0 flex-1 leading-snug break-words">
                    <span className="font-semibold" style={{ color: cityColor }}>
                      {displayLocation}
                    </span>
                    <span style={{ color: detailColor }}> · {detail}</span>
                  </span>
                  <span
                    className="shrink-0 font-ed-mono text-[11px] whitespace-nowrap tabular-nums"
                    style={{
                      color: row.live ? 'var(--ink2)' : 'var(--ink3)',
                      opacity: 0.8,
                    }}
                  >
                    {relTime}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
