import type { RepeatCalloutInfo } from '../lib/storage';

interface RepeatCalloutProps {
  callout: RepeatCalloutInfo | null;
}

export function RepeatCallout({ callout }: RepeatCalloutProps) {
  if (!callout) return null;

  const accentVar = callout.tone === 'good' ? 'var(--good)' : 'var(--warn)';

  return (
    <div id="repeat-callout" className="pt-1" role="status" aria-live="polite">
      <p
        className="font-ed-mono text-xs px-3 py-2 rounded border-l-2 m-0"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: accentVar,
          color: accentVar,
        }}
      >
        {callout.message}
      </p>
    </div>
  );
}
