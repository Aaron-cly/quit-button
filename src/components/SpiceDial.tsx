import { getSpiceMeta } from '../data/templates';
import { useI18n } from '../i18n/context';
import type { SpiceLevel } from '../types/protocol';

interface SpiceDialProps {
  spice: SpiceLevel;
  onChange: (level: SpiceLevel) => void;
}

const LEVELS: readonly SpiceLevel[] = [1, 2, 3, 4];

export function SpiceDial({ spice, onChange }: SpiceDialProps) {
  const { locale, t } = useI18n();
  const spiceMeta = getSpiceMeta(locale);
  const activeMeta = spiceMeta[spice];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-ed-mono">
        <span style={{ color: 'var(--cp-muted)' }}>{t.drawer.spiceDialLabel}</span>
        <span id="spice-active-label" className="font-bold" style={{ color: activeMeta.color }}>
          {t.drawer.spiceActiveLabel(spice, activeMeta.name)}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={t.drawer.spiceRadioAria}>
        {LEVELS.map((level) => {
          const meta = spiceMeta[level];
          const selected = level === spice;
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(level)}
              className="font-ed-mono text-xs py-2 px-1 border text-center cursor-pointer transition"
              style={{
                borderRadius: 'var(--cp-radius)',
                backgroundColor: selected ? 'var(--cp-panel-2)' : 'var(--cp-panel)',
                borderColor: selected ? meta.color : 'var(--cp-border)',
                color: selected ? meta.color : 'var(--cp-muted)',
              }}
            >
              <div className="font-bold">{t.drawer.spiceLevelBadge(level)}</div>
              <div className="opacity-75">{meta.shortLabel}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
