import type { SurfaceMode } from '../lib/storage';

interface TopUtilityBarProps {
  soundMuted: boolean;
  onToggleSound: () => void;
  surface: SurfaceMode;
  onToggleSurface: () => void;
  smashMode: boolean;
  onToggleSmashMode: () => void;
}

export function TopUtilityBar({
  soundMuted,
  onToggleSound,
  surface,
  onToggleSurface,
  smashMode,
  onToggleSmashMode,
}: TopUtilityBarProps) {
  const isDark = surface === 'dark';

  return (
    <header className="relative z-20 flex justify-end px-4 sm:px-5 pt-3 sm:pt-3.5">
      <div
        className="inline-flex items-center rounded-full border p-0.5 backdrop-blur-sm"
        style={{
          backgroundColor: 'var(--desk-pill-bg)',
          borderColor: 'var(--rule)',
        }}
      >
        <button
          id="smash-mode-toggle"
          type="button"
          onClick={onToggleSmashMode}
          className="inline-flex items-center gap-1.5 font-ed-mono text-[11px] tracking-wide px-2.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition hover:opacity-90 active:scale-95"
          style={{
            backgroundColor: smashMode ? 'var(--accent)' : 'transparent',
            color: smashMode ? '#ffffff' : 'var(--ink2)',
            fontWeight: smashMode ? 700 : 400,
          }}
          aria-pressed={smashMode}
          aria-label={
            smashMode
              ? 'Disable smash mode (currently no popups until 100 slams)'
              : 'Enable smash mode (no popups until 100 slams)'
          }
          title={
            smashMode
              ? 'Smash mode ON — no popups until 100 slams'
              : 'Smash mode: no popups until 100 slams'
          }
        >
          <svg
            viewBox="0 0 16 16"
            className="w-3.5 h-3.5 shrink-0"
            fill={smashMode ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9.2 1.5 3.5 9h4l-.7 5.5L12.5 7h-4l.7-5.5Z" />
          </svg>
          <span>SMASH</span>
        </button>

        <span
          className="w-px h-3.5 shrink-0 transition-opacity"
          style={{
            backgroundColor: 'var(--rule)',
            opacity: smashMode ? 0 : 1,
          }}
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onToggleSurface}
          className="inline-flex items-center gap-1.5 font-ed-mono text-[11px] tracking-wide px-2.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition hover:opacity-85"
          style={{
            color: 'var(--ink2)',
          }}
          aria-label={`Switch to ${isDark ? 'Day' : 'Night'} mode`}
          title={isDark ? 'Switch to Day mode (Light)' : 'Switch to Night mode (Dark)'}
        >
          {isDark ? (
            <svg
              viewBox="0 0 16 16"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M13.2 9.8A5.5 5.5 0 0 1 6.2 2.8a5.5 5.5 0 1 0 7 7Z" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 16 16"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="3" />
              <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
            </svg>
          )}
          <span>{isDark ? 'NIGHT' : 'DAY'}</span>
        </button>

        <span
          className="w-px h-3.5 shrink-0"
          style={{ backgroundColor: 'var(--rule)' }}
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onToggleSound}
          className="inline-flex items-center gap-1.5 font-ed-mono text-[11px] tracking-wide px-2.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition hover:opacity-85"
          style={{
            color: soundMuted ? 'var(--ink3)' : 'var(--ink2)',
          }}
          aria-pressed={!soundMuted}
          aria-label={soundMuted ? 'Unmute sound effects' : 'Mute sound effects'}
          title={soundMuted ? 'Unmute sound effects' : 'Mute sound effects'}
        >
          {soundMuted ? (
            <svg
              viewBox="0 0 16 16"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8.5 3.5 5 6.2H2.5v3.6H5l3.5 2.7V3.5Z" />
              <path d="m11 6 3 4M14 6l-3 4" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 16 16"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8.5 3.5 5 6.2H2.5v3.6H5l3.5 2.7V3.5Z" />
              <path d="M11 5.8a3.2 3.2 0 0 1 0 4.4M12.9 4.1a5.5 5.5 0 0 1 0 7.8" />
            </svg>
          )}
          <span>{soundMuted ? 'SFX OFF' : 'SFX ON'}</span>
        </button>
      </div>
    </header>
  );
}
