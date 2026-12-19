import { useI18n } from '../i18n/context';

export function OfficeWallClock() {
  const { t } = useI18n();
  return (
    <div
      id="office-wall-clock"
      aria-hidden="true"
      className="shrink-0 pointer-events-none flex flex-col items-center"
      title={t.hero.clockTitle}
    >
      <svg viewBox="0 0 96 96" className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md" fill="none">
        <circle cx="50" cy="51" r="35" fill="rgba(0,0,0,0.18)" />
        <circle
          cx="48"
          cy="48"
          r="35"
          fill="var(--clock-face)"
          stroke="var(--clock-rim)"
          strokeWidth="4.5"
        />
        <g stroke="var(--clock-hand)" strokeLinecap="round">
          <line x1="48" y1="19" x2="48" y2="25" strokeWidth="2.6" />
          <line x1="77" y1="48" x2="71" y2="48" strokeWidth="2.6" />
          <line x1="48" y1="77" x2="48" y2="71" strokeWidth="2.6" />
          <line x1="19" y1="48" x2="25" y2="48" strokeWidth="2.6" />
          <circle cx="62" cy="23.5" r="1.4" fill="var(--clock-hand)" />
          <circle cx="72.5" cy="34" r="1.4" fill="var(--clock-hand)" />
          <circle cx="72.5" cy="62" r="1.4" fill="var(--clock-hand)" />
          <circle cx="62" cy="72.5" r="1.4" fill="var(--clock-hand)" />
          <circle cx="34" cy="72.5" r="1.4" fill="var(--clock-hand)" />
          <circle cx="23.5" cy="62" r="1.4" fill="var(--clock-hand)" />
          <circle cx="23.5" cy="34" r="1.4" fill="var(--clock-hand)" />
          <circle cx="34" cy="23.5" r="1.4" fill="var(--clock-hand)" />
        </g>
        {/* Static 4:47 hands */}
        <line
          x1="48"
          y1="48"
          x2="61"
          y2="62"
          stroke="var(--clock-hand)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1="48"
          y1="48"
          x2="26"
          y2="40"
          stroke="var(--clock-hand)"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {/* Live ticking second hand */}
        <line
          className="clock-second"
          x1="48"
          y1="54"
          x2="48"
          y2="22"
          stroke="var(--accent)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="48" cy="48" r="2.8" fill="var(--accent)" />
      </svg>
    </div>
  );
}
