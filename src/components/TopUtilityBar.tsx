import { getLocaleMeta } from '../i18n';
import { useI18n } from '../i18n/context';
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
  const { locale, toggleLocale, t } = useI18n();
  const localeMeta = getLocaleMeta(locale);
  const isDark = surface === 'dark';

  return (
    <header className="relative z-20 flex justify-end px-3 sm:px-5 pt-3 sm:pt-3.5">
      <div
        className="inline-flex items-center max-w-full rounded-full border p-0.5 backdrop-blur-sm"
        style={{
          backgroundColor: 'var(--desk-pill-bg)',
          borderColor: 'var(--rule)',
        }}
      >
        <button
          id="smash-mode-toggle"
          type="button"
          onClick={onToggleSmashMode}
          className="inline-flex items-center gap-1 sm:gap-1.5 font-ed-mono text-[11px] tracking-wide px-2 sm:px-2.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition hover:opacity-90 active:scale-95"
          style={{
            backgroundColor: smashMode ? 'var(--accent)' : 'transparent',
            color: smashMode ? '#ffffff' : 'var(--ink2)',
            fontWeight: smashMode ? 700 : 400,
          }}
          aria-pressed={smashMode}
          aria-label={smashMode ? t.utilityBar.smashAriaOn : t.utilityBar.smashAriaOff}
          title={smashMode ? t.utilityBar.smashTitleOn : t.utilityBar.smashTitleOff}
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
          <span>{t.utilityBar.smashLabel}</span>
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
          className="inline-flex items-center gap-1 sm:gap-1.5 font-ed-mono text-[11px] tracking-wide px-2 sm:px-2.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition hover:opacity-85"
          style={{
            color: 'var(--ink2)',
          }}
          aria-label={isDark ? t.utilityBar.switchToDayAria : t.utilityBar.switchToNightAria}
          title={isDark ? t.utilityBar.switchToDayTitle : t.utilityBar.switchToNightTitle}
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
          <span>{isDark ? t.utilityBar.nightLabel : t.utilityBar.dayLabel}</span>
        </button>

        <span
          className="w-px h-3.5 shrink-0"
          style={{ backgroundColor: 'var(--rule)' }}
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onToggleSound}
          className="inline-flex items-center gap-1 sm:gap-1.5 font-ed-mono text-[11px] tracking-wide px-2 sm:px-2.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition hover:opacity-85"
          style={{
            color: soundMuted ? 'var(--ink3)' : 'var(--ink2)',
          }}
          aria-pressed={!soundMuted}
          aria-label={soundMuted ? t.utilityBar.unmuteSfxAria : t.utilityBar.muteSfxAria}
          title={soundMuted ? t.utilityBar.unmuteSfxAria : t.utilityBar.muteSfxAria}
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
          <span>{soundMuted ? t.utilityBar.sfxOffLabel : t.utilityBar.sfxOnLabel}</span>
        </button>

        <span
          className="w-px h-3.5 shrink-0"
          style={{ backgroundColor: 'var(--rule)' }}
          aria-hidden="true"
        />

        <button
          id="locale-toggle"
          type="button"
          onClick={toggleLocale}
          className="inline-flex items-center gap-1 sm:gap-1.5 font-ed-mono text-[11px] tracking-wide px-2 sm:px-2.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap transition hover:opacity-85 active:scale-95"
          style={{
            color: 'var(--ink2)',
          }}
          aria-label={t.utilityBar.langToggleAria}
          title={t.utilityBar.langToggleTitle}
        >
          <svg
            viewBox="0 0 16 16"
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="8" cy="8" r="6" />
            <path d="M2.3 8h11.4M8 2a9.2 9.2 0 0 1 0 12M8 2a9.2 9.2 0 0 0 0 12" />
          </svg>
          <span>{localeMeta.shortLabel}</span>
        </button>
      </div>
    </header>
  );
}
