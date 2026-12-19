const STORAGE_KEY = 'quit_button_v1';

export type SurfaceMode = 'dark' | 'light';

export interface LocalUserState {
  firstPressDate: string; // YYYY-MM-DD (empty if never pressed)
  pressDays: string[]; // Unique YYYY-MM-DD dates pressed
  totalLocalPresses: number; // Cumulative local impacts
  hasSentEmail: boolean; // Session-only flag (resets on refresh)
  sentTimestamp?: number;
  soundMuted: boolean;
  smashMode?: boolean;
  surfacePreference?: SurfaceMode;
  lastFields: {
    bossName: string;
    yourName: string;
    lastDay: string;
  };
}

export function getTodayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDefaultLastDay(now = new Date()): string {
  const future = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  return future.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function createDefaultLocalState(now = new Date()): LocalUserState {
  return {
    firstPressDate: '',
    pressDays: [],
    totalLocalPresses: 0,
    hasSentEmail: false,
    soundMuted: false,
    smashMode: false,
    lastFields: {
      bossName: 'Alex',
      yourName: 'Jordan',
      lastDay: getDefaultLastDay(now),
    },
  };
}

export function loadLocalState(now = new Date()): LocalUserState {
  const fallback = createDefaultLocalState(now);
  if (typeof window === 'undefined' || !window.localStorage) return fallback;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LocalUserState>;

    const pressDays = Array.isArray(parsed.pressDays)
      ? parsed.pressDays.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      : [];

    const firstPressDate =
      typeof parsed.firstPressDate === 'string' ? parsed.firstPressDate : pressDays[0] ?? '';

    const surfacePreference =
      parsed.surfacePreference === 'dark' || parsed.surfacePreference === 'light'
        ? parsed.surfacePreference
        : undefined;

    return {
      firstPressDate,
      pressDays: Array.from(new Set(pressDays)).sort(),
      totalLocalPresses:
        typeof parsed.totalLocalPresses === 'number' && Number.isFinite(parsed.totalLocalPresses)
          ? Math.max(0, Math.floor(parsed.totalLocalPresses))
          : 0,
      hasSentEmail: false,
      sentTimestamp: undefined,
      soundMuted: Boolean(parsed.soundMuted),
      smashMode: Boolean(parsed.smashMode),
      surfacePreference,
      lastFields: {
        bossName:
          typeof parsed.lastFields?.bossName === 'string' && parsed.lastFields.bossName.length <= 32
            ? parsed.lastFields.bossName
            : fallback.lastFields.bossName,
        yourName:
          typeof parsed.lastFields?.yourName === 'string' && parsed.lastFields.yourName.length <= 32
            ? parsed.lastFields.yourName
            : fallback.lastFields.yourName,
        lastDay:
          typeof parsed.lastFields?.lastDay === 'string' &&
          parsed.lastFields.lastDay.trim().length > 0 &&
          parsed.lastFields.lastDay.length <= 28
            ? parsed.lastFields.lastDay
            : fallback.lastFields.lastDay,
      },
    };
  } catch {
    return fallback;
  }
}

export function saveLocalState(state: LocalUserState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const persisted: Partial<LocalUserState> = { ...state };
    delete persisted.hasSentEmail;
    delete persisted.sentTimestamp;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function recordLocalPress(state: LocalUserState, now = new Date()): LocalUserState {
  const today = getTodayIsoDate(now);
  const pressDays = state.pressDays.includes(today)
    ? state.pressDays
    : [...state.pressDays, today].sort();
  const firstPressDate = state.firstPressDate || pressDays[0] || today;

  return {
    ...state,
    firstPressDate,
    pressDays,
    totalLocalPresses: state.totalLocalPresses + 1,
  };
}

export function recordLocalSent(state: LocalUserState, now = new Date()): LocalUserState {
  return {
    ...state,
    hasSentEmail: true,
    sentTimestamp: now.getTime(),
  };
}

export interface RepeatCalloutInfo {
  tone: 'good' | 'warn';
  message: string;
}

const SESSION_IMPACT_TIERS: ReadonlyArray<{ min: number; suffix: string }> = [
  { min: 40, suffix: 'The desk has officially resigned, too.' },
  { min: 30, suffix: "The desk didn't schedule that 4 PM sync." },
  { min: 20, suffix: "IT doesn't cover this under normal wear and tear." },
  { min: 10, suffix: "That's one way to clear your desk." },
  { min: 5, suffix: 'Save some of that energy for the exit interview.' },
];

export function getSessionImpactMessage(sessionImpacts: number): string {
  const unit = sessionImpacts === 1 ? 'impact' : 'impacts';
  const prefix = `${sessionImpacts} ${unit} this session.`;
  const tier = SESSION_IMPACT_TIERS.find((t) => sessionImpacts >= t.min);
  return tier ? `${prefix} ${tier.suffix}` : prefix;
}

/**
 * Escalating Repeat-Visit Callout Priority (Spec 01 §6):
 * 1. hasSentEmail === true
 * 2. pressDays.length >= 5
 * 3. pressDays.length >= 2
 * 4. sessionImpacts >= 1 (tiered copy at 1–4, 5, 10, 20, 30, 40+)
 * 5. Default: hidden (null)
 */
export function getRepeatCallout(
  state: LocalUserState,
  sessionImpacts: number,
): RepeatCalloutInfo | null {
  if (state.hasSentEmail) {
    return {
      tone: 'good',
      message: 'Departure logged. Welcome to the other side.',
    };
  }

  const formattedDate = state.firstPressDate ? formatShortDate(state.firstPressDate) : 'recently';

  if (state.pressDays.length >= 5) {
    return {
      tone: 'warn',
      message: `You've hit this on ${state.pressDays.length} different days since ${formattedDate}. Just send Level 2 already.`,
    };
  }

  if (state.pressDays.length >= 2) {
    return {
      tone: 'warn',
      message: `Back again? Day ${state.pressDays.length} since ${formattedDate}. Still pretending it's fine?`,
    };
  }

  if (sessionImpacts >= 1) {
    return {
      tone: 'warn',
      message: getSessionImpactMessage(sessionImpacts),
    };
  }

  return null;
}
