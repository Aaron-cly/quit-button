import { useEffect, useMemo, useState } from 'react';
import { PRESENCE_THRESHOLD } from '../config';
import { getCulpritLabel } from '../data/culprits';
import {
  type FeedRow,
  buildFeedRows,
  computeTopCulpritShares,
  formatQuotedCulprit,
} from '../lib/eventFeed';
import type { CulpritId, CulpritTally, TickerEvent } from '../types/protocol';

interface EditorialTelemetryProps {
  wantToQuit24h: number;
  actuallySentAllTime: number;
  activeUsers: number | null;
  lastSignalAt: number | null;
  recentEvents: TickerEvent[];
  topCulprits: CulpritTally[];
  selectedCulprit: CulpritId | null;
}

function formatRelativeTime(ts: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function renderRowDetail(row: FeedRow): string {
  if (row.kind === 'sent') {
    return `Ejection confirmed · Lvl ${row.spice ?? 1}`;
  }

  const culpritLabel = getCulpritLabel(row.culprit);
  const quoted = culpritLabel ? formatQuotedCulprit(culpritLabel) : null;

  if (row.milestone === 'button-broken') {
    const base = row.count > 1 ? `${row.count}× broke the button (40×)` : 'Broke the button (40×)';
    return quoted ? `${base} — ${quoted}` : base;
  }

  if (row.milestone === 'desk-shattered') {
    const base = row.count > 1 ? `${row.count}× shattered the desk` : 'Shattered the desk';
    return quoted ? `${base} — ${quoted}` : base;
  }

  if (quoted) {
    return row.count > 1 ? `${row.count}× ${quoted}` : quoted;
  }

  return row.count > 1 ? `${row.count} presses` : 'Hit the button';
}

export function EditorialTelemetry({
  wantToQuit24h,
  actuallySentAllTime,
  activeUsers,
  lastSignalAt,
  recentEvents,
  topCulprits,
  selectedCulprit,
}: EditorialTelemetryProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const showLivePresence = activeUsers !== null && activeUsers >= PRESENCE_THRESHOLD;
  const visibleRows = useMemo(() => buildFeedRows(recentEvents, 3), [recentEvents]);
  const topReasons = useMemo(() => computeTopCulpritShares(topCulprits, 3), [topCulprits]);

  let presenceLabel: string;
  if (showLivePresence) {
    presenceLabel = `${activeUsers.toLocaleString('en-US')} people staring at the button right now`;
  } else if (lastSignalAt !== null) {
    const rel = formatRelativeTime(lastSignalAt, now);
    presenceLabel =
      rel === 'Just now' ? 'Last signal just now · Live log' : `Last signal ${rel} · Recent log`;
  } else {
    presenceLabel = 'Standing by · Quiet desk';
  }

  return (
    <div id="block-telemetry" className="hero-block-telemetry space-y-4 min-w-0">
      {/* Unboxed Two-Counter Irony */}
      <div className="flex flex-wrap gap-x-10 gap-y-4 pt-1">
        <div className="flex flex-col">
          <strong
            id="counter-quit"
            className="font-ed-display text-3xl sm:text-4xl font-semibold leading-none tabular-nums"
            style={{ color: 'var(--ink)' }}
          >
            {wantToQuit24h.toLocaleString('en-US')}
          </strong>
          <span className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--ink3)' }}>
            Want to quit in the last 24h
          </span>
        </div>

        <div className="flex flex-col">
          <strong
            id="counter-sent"
            className="font-ed-display text-3xl sm:text-4xl font-semibold leading-none tabular-nums"
            style={{ color: 'var(--good)' }}
          >
            {actuallySentAllTime.toLocaleString('en-US')}
          </strong>
          <span className="text-xs sm:text-sm mt-1.5" style={{ color: 'var(--ink3)' }}>
            Actually sent the email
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
            <span style={{ color: 'var(--ink2)' }}>Top reasons · 24h</span>
            <span className="shrink-0 tabular-nums" style={{ color: 'var(--ink3)' }}>
              {topReasons.totalTagged.toLocaleString('en-US')} tagged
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
          Top reasons · 24h — pick what pushed you over the edge below.
        </div>
      ) : null}

      {/* Honest Presence Indicator & Deduplicated Live Dispatch Log */}
      <div className="pt-3.5 border-t space-y-2 min-w-0" style={{ borderColor: 'var(--rule2)' }}>
        <div className="flex items-center gap-2 text-xs font-ed-mono">
          <span
            id="presence-dot"
            className={`w-2 h-2 rounded-full shrink-0 ${showLivePresence ? 'dot-pulse' : ''}`}
            style={{ backgroundColor: showLivePresence ? 'var(--good)' : 'var(--stamp)' }}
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
              No signals logged yet — lift the guard to send the first one.
            </li>
          ) : (
            visibleRows.map((row) => {
              const relTime = formatRelativeTime(row.ts, now);
              const detail = renderRowDetail(row);
              const isSent = row.kind === 'sent';
              const hasMilestone = Boolean(row.milestone);

              const borderColor = isSent
                ? 'var(--good)'
                : row.live
                  ? 'var(--accent)'
                  : hasMilestone
                    ? 'var(--stamp)'
                    : 'var(--rule)';

              const cityColor = isSent
                ? 'var(--good)'
                : row.live || hasMilestone
                  ? 'var(--ink)'
                  : 'var(--ink2)';

              const detailColor = isSent
                ? 'var(--good)'
                : row.live
                  ? 'var(--ink)'
                  : 'var(--ink3)';

              return (
                <li
                  key={row.key}
                  className="flex items-baseline justify-between gap-2.5 pl-2.5 border-l-2 py-0.5 min-w-0"
                  style={{ borderColor }}
                >
                  <span className="min-w-0 flex-1 leading-snug break-words">
                    <span className="font-semibold" style={{ color: cityColor }}>
                      {row.location}
                    </span>
                    <span style={{ color: detailColor }}> · {detail}</span>
                  </span>
                  <span
                    className="shrink-0 font-ed-mono text-[11px] whitespace-nowrap tabular-nums"
                    style={{
                      color: isSent ? 'var(--good)' : row.live ? 'var(--ink2)' : 'var(--ink3)',
                      opacity: isSent ? 0.85 : 0.8,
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
