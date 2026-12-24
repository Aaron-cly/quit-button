import { describe, expect, it } from 'vitest';
import {
  FALLBACK_LOCATIONS,
  normalizeStoredLocation,
  resolveLocationFromCf,
} from '../../worker/location';

describe('resolveLocationFromCf', () => {
  it('always coarsens Hong Kong districts to Hong Kong', () => {
    expect(
      resolveLocationFromCf({ country: 'HK', city: 'Central', region: 'Central and Western' }, 'a1'),
    ).toBe('Hong Kong');
    expect(
      resolveLocationFromCf({ country: 'HK', city: 'Kwun Tong', region: 'Kwun Tong' }, 'a2'),
    ).toBe('Hong Kong');
    expect(
      resolveLocationFromCf({ country: 'HK', city: 'Sha Tin', region: 'Sha Tin' }, 'a3'),
    ).toBe('Hong Kong');
    expect(
      resolveLocationFromCf({ country: 'HK', city: 'Tsim Sha Tsui' }, 'a4'),
    ).toBe('Hong Kong');
    expect(
      resolveLocationFromCf({ country: 'hk', city: 'Some Obscure Village' }, 'a5'),
    ).toBe('Hong Kong');
  });

  it('coarsens other city-states and SARs (Macau, Singapore, etc.) to city level', () => {
    expect(resolveLocationFromCf({ country: 'MO', city: 'Taipa' }, 'b1')).toBe('Macau');
    expect(resolveLocationFromCf({ country: 'SG', city: 'Tampines' }, 'b2')).toBe('Singapore');
    expect(resolveLocationFromCf({ country: 'SG', city: 'Jurong West' }, 'b3')).toBe('Singapore');
    expect(resolveLocationFromCf({ country: 'MC', city: 'Monte-Carlo' }, 'b4')).toBe('Monaco');
  });

  it('coarsens sub-city wards/districts in direct-administered municipalities to city level', () => {
    expect(
      resolveLocationFromCf({ country: 'JP', regionCode: '13', city: 'Shibuya' }, 'c1'),
    ).toBe('Tokyo');
    expect(
      resolveLocationFromCf({ country: 'KR', regionCode: '11', city: 'Gangnam-gu' }, 'c2'),
    ).toBe('Seoul');
    expect(
      resolveLocationFromCf({ country: 'TW', regionCode: 'TPE', city: 'Xinyi District' }, 'c3'),
    ).toBe('Taipei');
    expect(
      resolveLocationFromCf({ country: 'TW', regionCode: 'NWT', city: 'Banqiao' }, 'c4'),
    ).toBe('New Taipei');
    expect(
      resolveLocationFromCf({ country: 'CN', regionCode: 'SH', city: 'Pudong' }, 'c5'),
    ).toBe('Shanghai');
  });

  it('keeps normal city-level locations intact for non-city-state countries', () => {
    expect(resolveLocationFromCf({ country: 'US', regionCode: 'TX', city: 'Austin' }, 'd1')).toBe(
      'Austin',
    );
    expect(resolveLocationFromCf({ country: 'US', regionCode: 'LA', city: 'Central' }, 'd2')).toBe(
      'Central',
    );
    expect(resolveLocationFromCf({ country: 'GB', regionCode: 'ENG', city: 'London' }, 'd3')).toBe(
      'London',
    );
    expect(resolveLocationFromCf({ country: 'JP', regionCode: '27', city: 'Osaka' }, 'd4')).toBe(
      'Osaka',
    );
    expect(resolveLocationFromCf({ country: 'GB', regionCode: 'SCT', city: 'Aberdeen' }, 'd5')).toBe(
      'Aberdeen',
    );
  });

  it('falls back to country name or deterministic office phrase when city is missing', () => {
    expect(resolveLocationFromCf({ country: 'TW' }, 'e1')).toBe('Taiwan');
    expect(resolveLocationFromCf({ country: 'US' }, 'e2')).toBe('the US');
    const fallback = resolveLocationFromCf(undefined, 'deadbeef');
    expect(FALLBACK_LOCATIONS).toContain(fallback);
  });
});

describe('normalizeStoredLocation', () => {
  it('migrates previously stored Hong Kong district strings to Hong Kong', () => {
    expect(normalizeStoredLocation('Central')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Central District')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Central and Western')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Kwun Tong')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Sha Tin District')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Tsuen Wan')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Kowloon')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Tsim Sha Tsui')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Causeway Bay')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Eastern District')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Southern District')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Islands District')).toBe('Hong Kong');
  });

  it('does not clobber unrelated cities or ambiguous names', () => {
    expect(normalizeStoredLocation('Hong Kong')).toBe('Hong Kong');
    expect(normalizeStoredLocation('Aberdeen')).toBe('Aberdeen');
    expect(normalizeStoredLocation('Queenstown')).toBe('Queenstown');
    expect(normalizeStoredLocation('Tokyo')).toBe('Tokyo');
    expect(normalizeStoredLocation('London')).toBe('London');
    expect(normalizeStoredLocation('Eastern')).toBe('Eastern');
  });
});
