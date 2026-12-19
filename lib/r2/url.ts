export const DEFAULT_R2_PUBLIC_URL =
  'https://slangtech.baselab.web.id';

const LEGACY_R2_HOSTS = new Set([
  'slangtech.fadhil.fun',
  'pub-4100a91369d84c2e86aebe695fec110b.r2.dev',
]);

export function getActiveR2PublicUrl(): string {
  const configured =
    process.env.R2_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL?.trim() ||
    DEFAULT_R2_PUBLIC_URL;

  return configured.replace(/\/+$/g, '');
}

export function normalizeR2PublicUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (LEGACY_R2_HOSTS.has(parsed.hostname.toLowerCase())) {
      const targetBase = getActiveR2PublicUrl();
      return `${targetBase}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    return rawUrl;
  }

  return rawUrl;
}
