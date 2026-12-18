import type { SurfaceMode } from '../lib/storage';

interface TopUtilityBarProps {
  soundMuted: boolean;
  onToggleSound: () => void;
  surface: SurfaceMode;
  onToggleSurface: () => void;
}

export function TopUtilityBar({
  soundMuted,
  onToggleSound,
  surface,
  onToggleSurface,
}: TopUtilityBarProps) {
  return (
    <header
      className="relative z-20 px-5 sm:px-8 pt-3.5 pb-3 flex flex-wrap items-center justify-between gap-3 border-b"
      style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--rule2)' }}
    >
      <div
        className="font-ed-mono text-xs tracking-wide flex flex-wrap items-center gap-x-2 gap-y-0.5"
        style={{ color: 'var(--stamp)' }}
      >
        <span>v1.0</span>
        <span className="opacity-45" aria-hidden="true">
          ·
        </span>
        <span>Zero sign-up</span>
        <span className="opacity-45" aria-hidden="true">
          ·
        </span>
        <span>Real-time solidarity</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleSurface}
          className="font-ed-mono text-xs px-2.5 py-1 rounded border cursor-pointer transition hover:opacity-90"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--rule)',
            color: 'var(--ink2)',
          }}
          aria-label={`Switch to ${surface === 'dark' ? 'Daylight' : 'Overtime'} mode`}
          title={surface === 'dark' ? 'Switch to Daylight (Light)' : 'Switch to Overtime (Dark)'}
        >
          {surface === 'dark' ? 'OVERTIME' : 'DAYLIGHT'}
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="font-ed-mono text-xs px-2.5 py-1 rounded border cursor-pointer transition hover:opacity-90"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--rule)',
            color: soundMuted ? 'var(--ink3)' : 'var(--ink2)',
          }}
          aria-pressed={!soundMuted}
        >
          {soundMuted ? 'SFX: MUTED' : 'SFX: ON'}
        </button>
      </div>
    </header>
  );
}
