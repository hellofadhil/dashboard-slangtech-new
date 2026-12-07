import { describe, expect, it } from 'vitest';
import { normalizeAuthEmail } from './email';

describe('normalizeAuthEmail', () => {
  it('appends @slangtech.asia when input has no @', () => {
    expect(normalizeAuthEmail('haifadhil')).toBe('haifadhil@slangtech.asia');
    expect(normalizeAuthEmail('  HaiFadhil  ')).toBe('haifadhil@slangtech.asia');
  });

  it('keeps full email address intact when @ is present', () => {
    expect(normalizeAuthEmail('Admin@Gmail.com')).toBe('admin@gmail.com');
    expect(normalizeAuthEmail('haifadhil@slangtech.asia')).toBe('haifadhil@slangtech.asia');
  });

  it('returns empty string for blank input', () => {
    expect(normalizeAuthEmail('   ')).toBe('');
  });
});
