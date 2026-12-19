import { describe, expect, it } from 'vitest';
import { DEFAULT_R2_PUBLIC_URL, normalizeR2PublicUrl } from './url';

describe('normalizeR2PublicUrl', () => {
  it('rewrites legacy hosts to the active custom R2 domain', () => {
    expect(
      normalizeR2PublicUrl('https://slangtech.fadhil.fun/classes/abc-cover.webp'),
    ).toBe(`${DEFAULT_R2_PUBLIC_URL}/classes/abc-cover.webp`);
    expect(
      normalizeR2PublicUrl('https://pub-4100a91369d84c2e86aebe695fec110b.r2.dev/classes/abc-cover.webp'),
    ).toBe(`${DEFAULT_R2_PUBLIC_URL}/classes/abc-cover.webp`);
  });

  it('preserves query parameters when rewriting legacy URLs', () => {
    expect(
      normalizeR2PublicUrl('https://slangtech.fadhil.fun/session-materials/a.pdf?download=1'),
    ).toBe(`${DEFAULT_R2_PUBLIC_URL}/session-materials/a.pdf?download=1`);
    expect(
      normalizeR2PublicUrl('https://pub-4100a91369d84c2e86aebe695fec110b.r2.dev/session-materials/a.pdf?download=1'),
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
