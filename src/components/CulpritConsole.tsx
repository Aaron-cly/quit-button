import { getCulpritLabel, getCulprits } from '../data/culprits';
import { useI18n } from '../i18n/context';
import type { CulpritId } from '../types/protocol';

interface CulpritConsoleProps {
  selectedCulprit: CulpritId | null;
  onSelectCulprit: (culprit: CulpritId | null) => void;
}

export function CulpritConsole({
  selectedCulprit,
  onSelectCulprit,
}: CulpritConsoleProps) {
  const { locale, t } = useI18n();
  const culprits = getCulprits(locale);
  const activeLabel = getCulpritLabel(selectedCulprit, locale);

  return (
    <section
      aria-label={t.culprits.ariaLabel}
      className="relative z-10 px-5 sm:px-8 py-6 space-y-3"
      style={{ backgroundColor: 'var(--desk-under)' }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-0.5">
          <span
            className="font-ed-mono text-xs font-semibold uppercase tracking-wider block"
            style={{ color: 'var(--ink3)' }}
          >
            {t.culprits.heading}
          </span>
          <p className="text-xs m-0" style={{ color: 'var(--ink3)' }}>
            {t.culprits.subcopy}
          </p>
        </div>

        <span
          id="selected-culprit-readout"
          className="font-ed-mono text-xs"
          style={{ color: 'var(--stamp)' }}
        >
          {activeLabel ?? t.culprits.noneSelected}
        </span>
      </div>

      <div id="culprit-grid" className="flex flex-wrap gap-2">
        {culprits.map((culprit) => {
          const active = selectedCulprit === culprit.id;
          return (
            <button
              key={culprit.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCulprit(active ? null : culprit.id)}
              className="px-3 py-2 text-xs rounded border cursor-pointer transition"
              style={{
                backgroundColor: active ? 'var(--hw-chip-active-bg)' : 'var(--card)',
                borderColor: active ? 'var(--hw-chip-active-bg)' : 'var(--rule)',
                color: active ? 'var(--hw-chip-active-ink)' : 'var(--ink2)',
                fontWeight: active ? 600 : 400,
              }}
            >
              {culprit.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
