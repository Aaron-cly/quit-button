import { useI18n } from '../i18n/context';
import type { OfficePing } from '../lib/officeIntervention';

interface OfficePingStackProps {
  pings: OfficePing[];
  onDismiss: (id: string) => void;
}

export function OfficePingStack({ pings, onDismiss }: OfficePingStackProps) {
  const { t } = useI18n();
  if (pings.length === 0) return null;

  return (
    <div
      id="office-ping-stack"
      aria-live="polite"
      className="fixed top-4 right-4 z-[35] w-[min(340px,calc(100vw-2rem))] pointer-events-none flex flex-col gap-2.5"
    >
      {pings.map((ping) => {
        const accentColor = ping.urgency === 'urgent' ? 'var(--accent)' : 'var(--warn)';
        return (
          <div
            key={ping.id}
            role="status"
            className="office-ping-enter pointer-events-auto rounded-xl border p-3.5 shadow-2xl"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: accentColor,
              boxShadow: '0 14px 36px -10px rgba(0, 0, 0, 0.55)',
            }}
          >
            <div className="flex items-start gap-3">
              {/* Avatar monogram */}
              <div
                className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center font-ed-mono text-xs font-bold border"
                style={{
                  backgroundColor: 'var(--card2)',
                  borderColor: 'var(--rule)',
                  color: accentColor,
                }}
                aria-hidden="true"
              >
                {ping.initials}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0 dot-pulse"
                      style={{ backgroundColor: accentColor }}
                      aria-hidden="true"
                    />
                    <span
                      className="text-xs font-semibold truncate"
                      style={{ color: 'var(--ink)' }}
                    >
                      {ping.sender}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-ed-mono text-[10px]" style={{ color: 'var(--ink3)' }}>
                      {ping.timestamp}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDismiss(ping.id)}
                      aria-label={t.officePing.dismissAria(ping.sender)}
                      className="w-5 h-5 rounded flex items-center justify-center text-xs cursor-pointer transition hover:opacity-80"
                      style={{ color: 'var(--ink3)' }}
                    >
                      ×
                    </button>
                  </div>
                </div>

                <div
                  className="font-ed-mono text-[10px] uppercase tracking-wider mt-0.5"
                  style={{ color: accentColor }}
                >
                  {ping.channel}
                </div>

                <p
                  className="text-xs leading-snug mt-1.5 m-0"
                  style={{ color: 'var(--ink2)' }}
                >
                  {ping.message}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
