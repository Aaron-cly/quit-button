import { type Locale, SUPPORTED_LOCALES, getMessages, isChineseLocale, isLocale } from '../i18n';

const STORAGE_KEY = 'quit_button_v1';

export type SurfaceMode = 'dark' | 'light';

export interface LocalUserState {
  firstPressDate: string; // YYYY-MM-DD (empty if never pressed)
  pressDays: string[]; // Unique YYYY-MM-DD dates pressed
  totalLocalPresses: number; // Cumulative local impacts
  soundMuted: boolean;
  smashMode?: boolean;
  surfacePreference?: SurfaceMode;
  localePreference?: Locale;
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

export function getDefaultLastDay(now = new Date(), locale: Locale = 'en'): string {
  const future = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  if (isChineseLocale(locale)) {
    return `${future.getFullYear()}年${future.getMonth() + 1}月${future.getDate()}日`;
  }
  return future.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string, locale: Locale = 'en'): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  if (isChineseLocale(locale)) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function createDefaultLocalState(
  now = new Date(),
  locale: Locale = 'en',
): LocalUserState {
  const defaults = getMessages(locale).defaults;
  return {
    firstPressDate: '',
    pressDays: [],
    totalLocalPresses: 0,
    soundMuted: false,
    smashMode: false,
    lastFields: {
      bossName: defaults.bossName,
      yourName: defaults.yourName,
      lastDay: getDefaultLastDay(now, locale),
    },
  };
}

/**
 * When the user switches languages, seamlessly translate untouched built-in default
 * form fields while preserving any custom boss name, user name, or date the user typed.
 */
export function syncUntouchedDefaultFields(
  fields: LocalUserState['lastFields'],
  targetLocale: Locale,
  now = new Date(),
): LocalUserState['lastFields'] {
  const targetDefaults = getMessages(targetLocale).defaults;
  const knownBossDefaults = new Set(
    SUPPORTED_LOCALES.map((loc) => getMessages(loc).defaults.bossName),
  );
  const knownYourDefaults = new Set(
    SUPPORTED_LOCALES.map((loc) => getMessages(loc).defaults.yourName),
  );
  const knownLastDayDefaults = new Set<string>();
  for (const loc of SUPPORTED_LOCALES) {
    knownLastDayDefaults.add(getDefaultLastDay(now, loc));
    // Also tolerate a +/-1 day midnight boundary if the tab stayed open across midnight
    knownLastDayDefaults.add(
      getDefaultLastDay(new Date(now.getTime() - 24 * 60 * 60 * 1000), loc),
    );
  }

  return {
    bossName:
      !fields.bossName.trim() || knownBossDefaults.has(fields.bossName)
        ? targetDefaults.bossName
        : fields.bossName,
    yourName:
      !fields.yourName.trim() || knownYourDefaults.has(fields.yourName)
        ? targetDefaults.yourName
        : fields.yourName,
    lastDay:
      !fields.lastDay.trim() || knownLastDayDefaults.has(fields.lastDay)
        ? getDefaultLastDay(now, targetLocale)
        : fields.lastDay,
  };
}

export function loadLocalState(
  now = new Date(),
  defaultLocale: Locale = 'en',
): LocalUserState {
  const fallback = createDefaultLocalState(now, defaultLocale);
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

    const localePreference = isLocale(parsed.localePreference)
      ? parsed.localePreference
      : undefined;

    return {
      firstPressDate,
      pressDays: Array.from(new Set(pressDays)).sort(),
      totalLocalPresses:
        typeof parsed.totalLocalPresses === 'number' && Number.isFinite(parsed.totalLocalPresses)
          ? Math.max(0, Math.floor(parsed.totalLocalPresses))
          : 0,
      soundMuted: Boolean(parsed.soundMuted),
      smashMode: Boolean(parsed.smashMode),
      surfacePreference,
      localePreference,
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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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

export interface RepeatCalloutInfo {
  tone: 'good' | 'warn';
  message: string;
}

export function getSessionImpactMessage(
  sessionImpacts: number,
  locale: Locale = 'en',
): string {
  const copy = getMessages(locale).repeatCallout;
  const prefix = copy.sessionPrefix(sessionImpacts);
  let suffix: string | null = null;
  if (sessionImpacts >= 300) suffix = copy.tiers.at300;
  else if (sessionImpacts >= 150) suffix = copy.tiers.at150;
  else if (sessionImpacts >= 100) suffix = copy.tiers.at100;
  else if (sessionImpacts >= 60) suffix = copy.tiers.at60;
  else if (sessionImpacts >= 40) suffix = copy.tiers.at40;
  else if (sessionImpacts >= 30) suffix = copy.tiers.at30;
  else if (sessionImpacts >= 20) suffix = copy.tiers.at20;
  else if (sessionImpacts >= 10) suffix = copy.tiers.at10;
  else if (sessionImpacts >= 5) suffix = copy.tiers.at5;

  if (!suffix) return prefix;
  return isChineseLocale(locale) ? `${prefix}${suffix}` : `${prefix} ${suffix}`;
}

/**
 * Escalating Repeat-Visit Callout Priority:
 * 1. pressDays.length >= 5
 * 2. pressDays.length >= 2
 * 3. sessionImpacts >= 1 (tiered copy at 1–4, 5, 10, 20, 30, 40+)
 * 4. Default: hidden (null)
 */
export function getRepeatCallout(
  state: LocalUserState,
  sessionImpacts: number,
  locale: Locale = 'en',
): RepeatCalloutInfo | null {
  const copy = getMessages(locale).repeatCallout;
  const formattedDate = state.firstPressDate
    ? formatShortDate(state.firstPressDate, locale)
    : copy.recentFallback;

  if (state.pressDays.length >= 5) {
    return {
      tone: 'warn',
      message: copy.daysFivePlus(state.pressDays.length, formattedDate),
    };
  }

  if (state.pressDays.length >= 2) {
    return {
      tone: 'warn',
      message: copy.daysTwoPlus(state.pressDays.length, formattedDate),
    };
  }

  if (sessionImpacts >= 1) {
    return {
      tone: 'warn',
      message: getSessionImpactMessage(sessionImpacts, locale),
    };
  }

  return null;
}
