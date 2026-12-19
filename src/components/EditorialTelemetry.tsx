import { useEffect, useMemo, useState } from 'react';
import { getCulpritLabel } from '../data/culprits';
import { type Locale, type Messages, localizeLocation } from '../i18n';
import { useI18n } from '../i18n/context';
import {
  type FeedRow,
  buildFeedRows,
  computeTopCulpritShares,
  formatQuotedCulprit,
} from '../lib/eventFeed';
import type { CulpritId, CulpritTally, TickerEvent } from '../types/protocol';

interface EditorialTelemetryProps {
  wantToQuit24h: number;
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

export function EditorialTelemetry({
  wantToQuit24h,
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

  const isOnline = activeUsers !== null && activeUsers > 0;
  const visibleRows = useMemo(() => buildFeedRows(recentEvents, 3), [recentEvents]);
  const topReasons = useMemo(
    () => computeTopCulpritShares(topCulprits, 3, locale),
    [topCulprits, locale],
  );

  let presenceLabel: string;
  if (lastSignalAt !== null) {
    const rel = formatRelativeTime(lastSignalAt, now, t);
    presenceLabel =
      rel === t.telemetry.relJustNow ? t.telemetry.presenceJustNow : t.telemetry.presenceRecent(rel);
  } else {
    presenceLabel = t.telemetry.presenceStandingBy;
  }

  return (
    <div id="block-telemetry" className="hero-block-telemetry space-y-4 min-w-0">
      {/* Unboxed Rolling 24h & Online Counters */}
      <div className="grid grid-cols-2 gap-x-5 sm:flex sm:flex-wrap sm:gap-x-10 gap-y-3 pt-1">
        <div className="flex flex-col min-w-0">
          <strong
            id="counter-quit"
            className="font-ed-display text-3xl sm:text-4xl font-semibold leading-none tabular-nums"
            style={{ color: 'var(--ink)' }}
          >
            {wantToQuit24h.toLocaleString('en-US')}
          </strong>
          <span className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--ink3)' }}>
            {t.telemetry.wantToQuit24hLabel}
          </span>
        </div>

        <div className="flex flex-col min-w-0">
          <strong
            id="counter-online"
            className="font-ed-display text-3xl sm:text-4xl font-semibold leading-none tabular-nums flex items-center gap-2"
            style={{ color: isOnline ? 'var(--good)' : 'var(--ink)' }}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'dot-pulse' : ''}`}
              style={{ backgroundColor: isOnline ? 'var(--good)' : 'var(--ink3)' }}
              aria-hidden="true"
            />
            <span>{activeUsers !== null ? activeUsers.toLocaleString('en-US') : '—'}</span>
          </strong>
          <span className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--ink3)' }}>
            {t.telemetry.clickingRightNowLabel}
          </span>
        </div>
      </div>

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
          <span id="presence-text" style={{ color: 'var(--ink2)' }}>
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
