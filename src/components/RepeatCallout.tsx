import type { RepeatCalloutInfo } from '../lib/storage';

interface RepeatCalloutProps {
  callout: RepeatCalloutInfo | null;
}

export function RepeatCallout({ callout }: RepeatCalloutProps) {
  if (!callout) return null;

  const accentVar = callout.tone === 'good' ? 'var(--good)' : 'var(--warn)';

  return (
    <div
      id="repeat-callout"
      className="repeat-callout-enter mt-2 pt-2 border-t"
      style={{ borderColor: 'var(--rule2)' }}
      role="status"
      aria-live="polite"
    >
      <p
        className="font-ed-mono text-[11px] sm:text-xs leading-snug pl-2.5 border-l-2 m-0"
        style={{
          borderColor: accentVar,
          color: accentVar,
        }}
      >
        {callout.message}
      </p>
    </div>
  );
}
