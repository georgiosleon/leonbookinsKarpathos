import { describe, expect, it } from 'vitest';
import { formatMoney } from './i18n.jsx';

describe('formatMoney', () => {
  it('formats finite numbers as EUR', () => {
    expect(formatMoney(1234.5, 'en-GB')).toBe('€1,234.50');
    expect(formatMoney('0', 'en-GB')).toBe('€0.00');
  });

  it('falls back to zero for missing or invalid values', () => {
    expect(formatMoney(undefined, 'en-GB')).toBe('€0.00');
    expect(formatMoney(null, 'en-GB')).toBe('€0.00');
    expect(formatMoney('', 'en-GB')).toBe('€0.00');
    expect(formatMoney('abc', 'en-GB')).toBe('€0.00');
  });
});
