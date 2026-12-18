import { useEffect, useState } from 'react';
import { PRESENCE_THRESHOLD } from '../config';
import { getCulpritLabel } from '../data/culprits';
import type { TickerEvent } from '../types/protocol';

interface EditorialTelemetryProps {
  wantToQuit24h: number;
  actuallySentAllTime: number;
  activeUsers: number | null;
  lastSignalAt: number | null;
  recentEvents: TickerEvent[];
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

export function EditorialTelemetry({
  wantToQuit24h,
  actuallySentAllTime,
  activeUsers,
  lastSignalAt,
  recentEvents,
}: EditorialTelemetryProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const showLivePresence = activeUsers !== null && activeUsers >= PRESENCE_THRESHOLD;
  const visibleEvents = recentEvents.slice(0, 3);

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

      {/* Honest Presence Indicator & 3-Line Quiet Event Log */}
      <div className="pt-3.5 border-t space-y-2" style={{ borderColor: 'var(--rule2)' }}>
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
          {visibleEvents.length === 0 ? (
            <li
              className="pl-2.5 border-l-2 py-0.5 truncate"
              style={{ borderColor: 'var(--rule)', color: 'var(--ink3)' }}
            >
              No signals logged yet — lift the guard to send the first one.
            </li>
          ) : (
            visibleEvents.map((ev) => {
              const relTime = formatRelativeTime(ev.ts, now);
              if (ev.kind === 'sent') {
                return (
                  <li
                    key={ev.id}
                    className="pl-2.5 border-l-2 py-0.5 truncate"
                    style={{ borderColor: 'var(--good)', color: 'var(--good)' }}
                  >
                    <span className="font-ed-mono font-semibold">Ejection confirmed</span> ·{' '}
                    {ev.location} · Level {ev.spice ?? 1}{' '}
                    <span className="opacity-70">({relTime})</span>
                  </li>
                );
              }

              const culpritLabel = getCulpritLabel(ev.culprit);
              return (
                <li
                  key={ev.id}
                  className="pl-2.5 border-l-2 py-0.5 truncate"
                  style={{
                    borderColor: ev.live ? 'var(--accent)' : 'var(--rule)',
                    color: ev.live ? 'var(--ink)' : 'var(--ink3)',
                  }}
                >
                  <span>
                    Someone in {ev.location} pressed
                    {culpritLabel ? ` — "${culpritLabel}"` : ''}
                  </span>{' '}
                  <span className="font-ed-mono opacity-75">· {relTime}</span>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
