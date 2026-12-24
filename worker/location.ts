export interface CfLocationFields {
  country?: unknown;
  city?: unknown;
  region?: unknown;
  regionCode?: unknown;
}

export const FALLBACK_LOCATIONS = [
  'an open-plan office',
  'a Slack huddle',
  'a quiet cubicle',
  'somewhere nearby',
] as const;

/**
 * City-states and SARs where Cloudflare's `cf.city` returns sub-city districts,
 * neighborhoods, or parishes (e.g. "Central", "Kwun Tong", "Sha Tin", "Tampines").
 * Always coarsen these territories to city level.
 */
const CITY_STATE_NAMES: Record<string, string> = {
  HK: 'Hong Kong',
  MO: 'Macau',
  SG: 'Singapore',
  MC: 'Monaco',
  VA: 'Vatican City',
  GI: 'Gibraltar',
  SM: 'San Marino',
};

/**
 * Direct-administered municipalities / metropolises where `cf.city` frequently
 * resolves to an inner ward or district (e.g. Shibuya, Gangnam-gu, Xinyi, Chaoyang)
 * while `cf.regionCode` cleanly identifies the city itself.
 */
const MUNICIPALITY_REGIONS: Record<string, string> = {
  'JP:13': 'Tokyo',
  'KR:11': 'Seoul',
  'KR:26': 'Busan',
  'KR:28': 'Incheon',
  'TW:TPE': 'Taipei',
  'TW:NWT': 'New Taipei',
  'TW:TAO': 'Taoyuan',
  'TW:TXG': 'Taichung',
  'TW:TNN': 'Tainan',
  'TW:KHH': 'Kaohsiung',
  'TW:KEE': 'Keelung',
  'CN:BJ': 'Beijing',
  'CN:SH': 'Shanghai',
  'CN:TJ': 'Tianjin',
  'CN:CQ': 'Chongqing',
};

const COUNTRY_NAMES: Record<string, string> = {
  US: 'the US',
  GB: 'the UK',
  CA: 'Canada',
  AU: 'Australia',
  DE: 'Germany',
  FR: 'France',
  NL: 'the Netherlands',
  SE: 'Sweden',
  NO: 'Norway',
  DK: 'Denmark',
  IE: 'Ireland',
  CH: 'Switzerland',
  ES: 'Spain',
  IT: 'Italy',
  PT: 'Portugal',
  PL: 'Poland',
  JP: 'Japan',
  KR: 'South Korea',
  SG: 'Singapore',
  IN: 'India',
  NZ: 'New Zealand',
  BR: 'Brazil',
  MX: 'Mexico',
  TW: 'Taiwan',
  CN: 'China',
  HK: 'Hong Kong',
  MO: 'Macau',
  IL: 'Israel',
  MC: 'Monaco',
  VA: 'Vatican City',
  GI: 'Gibraltar',
  SM: 'San Marino',
};

/**
 * Unambiguous sub-city district / area names previously stored from `cf.city`
 * for city-states (primarily Hong Kong, plus Macau & Singapore). Used to migrate
 * existing Durable Object rows and hibernated WebSocket attachments to city level.
 */
const STORED_SUBCITY_EXACT: Record<string, string> = {
  // Generic-word HK administrative districts (only matched when "district" is present)
  'eastern district': 'Hong Kong',
  'southern district': 'Hong Kong',
  'north district': 'Hong Kong',
  'islands district': 'Hong Kong',
};

const STORED_SUBCITY_BASE: Record<string, string> = {
  // Hong Kong — 18 districts & common MaxMind `cf.city` entries
  central: 'Hong Kong',
  'central and western': 'Hong Kong',
  'central & western': 'Hong Kong',
  'wan chai': 'Hong Kong',
  wanchai: 'Hong Kong',
  'yau tsim mong': 'Hong Kong',
  'sham shui po': 'Hong Kong',
  'kowloon city': 'Hong Kong',
  'wong tai sin': 'Hong Kong',
  'kwun tong': 'Hong Kong',
  'kwai tsing': 'Hong Kong',
  'tsuen wan': 'Hong Kong',
  'tuen mun': 'Hong Kong',
  'yuen long': 'Hong Kong',
  'tai po': 'Hong Kong',
  'sha tin': 'Hong Kong',
  shatin: 'Hong Kong',
  'sai kung': 'Hong Kong',
  kowloon: 'Hong Kong',
  'new territories': 'Hong Kong',
  'hong kong island': 'Hong Kong',
  admiralty: 'Hong Kong',
  'causeway bay': 'Hong Kong',
  'tsim sha tsui': 'Hong Kong',
  'mong kok': 'Hong Kong',
  mongkok: 'Hong Kong',
  'north point': 'Hong Kong',
  'quarry bay': 'Hong Kong',
  'chai wan': 'Hong Kong',
  'shau kei wan': 'Hong Kong',
  'sheung wan': 'Hong Kong',
  'sai ying pun': 'Hong Kong',
  'kennedy town': 'Hong Kong',
  'mid-levels': 'Hong Kong',
  'mid levels': 'Hong Kong',
  'happy valley': 'Hong Kong',
  'tin hau': 'Hong Kong',
  'fortress hill': 'Hong Kong',
  'tai koo': 'Hong Kong',
  taikoo: 'Hong Kong',
  'taikoo shing': 'Hong Kong',
  'heng fa chuen': 'Hong Kong',
  'ap lei chau': 'Hong Kong',
  'wong chuk hang': 'Hong Kong',
  'pok fu lam': 'Hong Kong',
  pokfulam: 'Hong Kong',
  'repulse bay': 'Hong Kong',
  'hung hom': 'Hong Kong',
  'to kwa wan': 'Hong Kong',
  'kowloon tong': 'Hong Kong',
  'kowloon bay': 'Hong Kong',
  'diamond hill': 'Hong Kong',
  'cheung sha wan': 'Hong Kong',
  'lai chi kok': 'Hong Kong',
  'mei foo': 'Hong Kong',
  'tai kok tsui': 'Hong Kong',
  'yau ma tei': 'Hong Kong',
  'ho man tin': 'Hong Kong',
  whampoa: 'Hong Kong',
  'san po kong': 'Hong Kong',
  'lok fu': 'Hong Kong',
  'ngau tau kok': 'Hong Kong',
  'lam tin': 'Hong Kong',
  'yau tong': 'Hong Kong',
  'lei yue mun': 'Hong Kong',
  'kwai chung': 'Hong Kong',
  'tsing yi': 'Hong Kong',
  'tseung kwan o': 'Hong Kong',
  'hang hau': 'Hong Kong',
  'po lam': 'Hong Kong',
  'tai wai': 'Hong Kong',
  'fo tan': 'Hong Kong',
  'ma on shan': 'Hong Kong',
  fanling: 'Hong Kong',
  'sheung shui': 'Hong Kong',
  'tin shui wai': 'Hong Kong',
  'tung chung': 'Hong Kong',
  'discovery bay': 'Hong Kong',
  'cheung chau': 'Hong Kong',
  'lamma island': 'Hong Kong',
  'lantau island': 'Hong Kong',
  'peng chau': 'Hong Kong',
  'mui wo': 'Hong Kong',

  // Macau areas
  taipa: 'Macau',
  coloane: 'Macau',
  cotai: 'Macau',

  // Unambiguous Singapore planning areas
  tampines: 'Singapore',
  'jurong east': 'Singapore',
  'jurong west': 'Singapore',
  bedok: 'Singapore',
  punggol: 'Singapore',
  sengkang: 'Singapore',
  'ang mo kio': 'Singapore',
  bishan: 'Singapore',
  'bukit merah': 'Singapore',
  'bukit timah': 'Singapore',
  'bukit batok': 'Singapore',
  'bukit panjang': 'Singapore',
  'choa chu kang': 'Singapore',
  geylang: 'Singapore',
  hougang: 'Singapore',
  kallang: 'Singapore',
  'pasir ris': 'Singapore',
  sembawang: 'Singapore',
  serangoon: 'Singapore',
  'toa payoh': 'Singapore',
  yishun: 'Singapore',
  changi: 'Singapore',
  sentosa: 'Singapore',
  tuas: 'Singapore',
};

export function sanitizeLocation(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;
  return cleaned.slice(0, 32);
}

export function deterministicFallback(seedHex: string): string {
  let acc = 0;
  for (let i = 0; i < Math.min(seedHex.length, 8); i++) {
    acc = (acc * 31 + seedHex.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_LOCATIONS[acc % FALLBACK_LOCATIONS.length];
}

export function normalizeStoredLocation(location: string): string {
  const trimmed = location.trim();
  if (!trimmed) return location;
  const lower = trimmed.toLowerCase();

  const exact = STORED_SUBCITY_EXACT[lower];
  if (exact) return exact;

  const base = lower.endsWith(' district') ? lower.slice(0, -' district'.length).trim() : lower;
  return STORED_SUBCITY_BASE[base] ?? trimmed;
}

export function resolveLocationFromCf(
  cf: CfLocationFields | undefined,
  ipHash: string,
): string {
  const countryCode = typeof cf?.country === 'string' ? cf.country.trim().toUpperCase() : '';
  if (countryCode && CITY_STATE_NAMES[countryCode]) {
    return CITY_STATE_NAMES[countryCode];
  }

  const regionCode = typeof cf?.regionCode === 'string' ? cf.regionCode.trim().toUpperCase() : '';
  if (countryCode && regionCode) {
    const municipality = MUNICIPALITY_REGIONS[`${countryCode}:${regionCode}`];
    if (municipality) return municipality;
  }

  const city = sanitizeLocation(cf?.city);
  if (city) {
    return countryCode ? city : normalizeStoredLocation(city);
  }

  if (countryCode && COUNTRY_NAMES[countryCode]) {
    return COUNTRY_NAMES[countryCode];
  }

  return deterministicFallback(ipHash);
}

export function extractLocation(request: Request, ipHash: string): string {
  const cf = (request as Request & { cf?: CfLocationFields }).cf;
  return resolveLocationFromCf(cf, ipHash);
}
