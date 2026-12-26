import * as fs from 'fs';
import * as path from 'path';
import en from '../en';
import ar from '../ar';
import { pluralCategory, translate, flipIcon } from '../index';

const flatten = (obj: any, prefix = ''): Record<string, any> =>
  Object.entries(obj).reduce((acc, [key, value]) => {
    const full = prefix ? `${prefix}.${key}` : key;
    const isPlural = typeof value === 'object' && value !== null && 'other' in value;
    if (typeof value === 'string' || isPlural) acc[full] = value;
    else Object.assign(acc, flatten(value, full));
    return acc;
  }, {} as Record<string, any>);

const placeholders = (value: any): string[] => {
  const text = typeof value === 'string' ? value : Object.values(value).join(' ');
  return Array.from(new Set(text.match(/\{\{\s*\w+\s*\}\}/g) ?? [])).sort();
};

// Every t('...') key written in the app's source
const usedKeys = (): string[] => {
  const keys = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__' && entry.name !== 'i18n') walk(full);
      } else if (/\.tsx?$/.test(entry.name)) {
        const source = fs.readFileSync(full, 'utf8');
        for (const m of source.matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g)) keys.add(m[1]);
        for (const m of source.matchAll(/labelKey: '([a-zA-Z0-9_.]+)'/g)) keys.add(m[1]);
      }
    }
  };
  walk(path.join(__dirname, '..', '..'));
  return [...keys].sort();
};

describe('translations', () => {
  const enFlat = flatten(en);
  const arFlat = flatten(ar);

  it('has an English string for every key the app uses', () => {
    const missing = usedKeys().filter(key => !(key in enFlat));
    expect(missing).toEqual([]);
  });

  it('has Arabic for every English key and nothing extra', () => {
    expect(Object.keys(arFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it('keeps the same placeholders in Arabic', () => {
    const mismatched = Object.keys(enFlat).filter(
      key => placeholders(enFlat[key]).join() !== placeholders(arFlat[key]).join(),
    );
    expect(mismatched).toEqual([]);
  });
});

describe('translate', () => {
  it('fills placeholders', () => {
    expect(translate('en', 'quickMatch.waitingFor', { name: '@sam' })).toBe('Waiting for @sam');
    expect(translate('ar', 'quickMatch.waitingFor', { name: '@sam' })).toBe('بانتظار @sam');
  });

  it('picks English plural forms', () => {
    expect(translate('en', 'common.boards', { count: 1 })).toBe('1 board');
    expect(translate('en', 'common.boards', { count: 3 })).toBe('3 boards');
  });

  it('picks all six Arabic plural forms', () => {
    expect(translate('ar', 'common.players', { count: 0 })).toBe('لا يوجد لاعبون');
    expect(translate('ar', 'common.players', { count: 1 })).toBe('لاعب واحد');
    expect(translate('ar', 'common.players', { count: 2 })).toBe('لاعبان');
    expect(translate('ar', 'common.players', { count: 5 })).toBe('5 لاعبين');
    expect(translate('ar', 'common.players', { count: 11 })).toBe('11 لاعبًا');
    expect(translate('ar', 'common.players', { count: 100 })).toBe('100 لاعب');
  });

  it('follows the CLDR Arabic plural rules', () => {
    expect([0, 1, 2, 3, 10, 11, 99, 100, 102, 103, 111].map(n => pluralCategory('ar', n))).toEqual([
      'zero', 'one', 'two', 'few', 'few', 'many', 'many', 'other', 'other', 'few', 'many',
    ]);
  });

  it('returns the key when it is unknown', () => {
    expect(translate('ar', 'no.such.key')).toBe('no.such.key');
  });

  it('leaves icons alone in left-to-right layouts', () => {
    expect(flipIcon('chevron-right')).toBe('chevron-right');
  });
});

describe('beacon and radius text in Arabic', () => {
  const { useI18nStore } = require('../index');
  const { formatLength, formatClock } = require('@/utils/beaconLength');
  const { formatKm } = require('@/utils/radius');

  beforeAll(() => useI18nStore.setState({ language: 'ar' }));
  afterAll(() => useI18nStore.setState({ language: 'en' }));

  it('formats lengths, clock times and distances', () => {
    expect(formatLength(45)).toBe('45 دقيقة');
    expect(formatLength(120)).toBe('ساعتان');
    expect(formatLength(150)).toBe('2 س 30 د');
    const now = new Date(2026, 11, 22, 10, 0);
    expect(formatClock(new Date(2026, 11, 22, 17, 5), now)).toBe('5:05 م');
    expect(formatClock(new Date(2026, 11, 23, 9, 0), now)).toBe('9:00 ص غدًا');
    expect(formatKm(1000)).toBe('1,000 كم');
  });
});
