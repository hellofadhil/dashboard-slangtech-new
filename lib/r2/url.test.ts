import { describe, expect, it } from 'vitest';
import { DEFAULT_R2_PUBLIC_URL, normalizeR2PublicUrl } from './url';

describe('normalizeR2PublicUrl', () => {
  it('rewrites legacy slangtech.fadhil.fun URLs to the r2.dev domain', () => {
    expect(
      normalizeR2PublicUrl('https://slangtech.fadhil.fun/classes/abc-cover.webp'),
    ).toBe(`${DEFAULT_R2_PUBLIC_URL}/classes/abc-cover.webp`);
  });

  it('preserves query parameters when rewriting legacy URLs', () => {
    expect(
      normalizeR2PublicUrl('https://slangtech.fadhil.fun/session-materials/a.pdf?download=1'),
    ).toBe(`${DEFAULT_R2_PUBLIC_URL}/session-materials/a.pdf?download=1`);
  });

  it('leaves non-legacy and external URLs unchanged', () => {
    expect(
      normalizeR2PublicUrl('https://youtu.be/dQw4w9WgXcQ'),
    ).toBe('https://youtu.be/dQw4w9WgXcQ');
    expect(
      normalizeR2PublicUrl(`${DEFAULT_R2_PUBLIC_URL}/events/banner.webp`),
    ).toBe(`${DEFAULT_R2_PUBLIC_URL}/events/banner.webp`);
  });
});
