import { CULPRITS, getCulpritLabel } from '../data/culprits';
import type { CulpritId } from '../types/protocol';

interface CulpritConsoleProps {
  selectedCulprit: CulpritId | null;
  onSelectCulprit: (culprit: CulpritId | null) => void;
  showPeekSpacer: boolean;
}

export function CulpritConsole({
  selectedCulprit,
  onSelectCulprit,
  showPeekSpacer,
}: CulpritConsoleProps) {
  const activeLabel = getCulpritLabel(selectedCulprit);

  return (
    <section
      aria-label="What pushed you over the edge"
      className="relative z-10 px-5 sm:px-8 py-6 space-y-3"
      style={{ backgroundColor: 'var(--desk-under)' }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-0.5">
          <span
            className="font-ed-mono text-xs font-semibold uppercase tracking-wider block"
            style={{ color: 'var(--ink3)' }}
          >
            What pushed you over the edge?
          </span>
          <p className="text-xs m-0" style={{ color: 'var(--ink3)' }}>
            Optional — tags your anonymous signal and tailors your resignation draft.
          </p>
        </div>

        <span
          id="selected-culprit-readout"
          className="font-ed-mono text-xs"
          style={{ color: 'var(--stamp)' }}
        >
          {activeLabel ?? 'None selected'}
        </span>
      </div>

      <div id="culprit-grid" className="flex flex-wrap gap-2">
        {CULPRITS.map((culprit) => {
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

      {showPeekSpacer && <div id="peek-spacer" className="h-24" aria-hidden="true" />}
    </section>
  );
}
