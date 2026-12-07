export const DEFAULT_AUTH_EMAIL_DOMAIN = 'slangtech.asia';

export function normalizeAuthEmail(rawInput: string): string {
  const cleaned = rawInput.trim().toLowerCase();

  if (!cleaned) {
    return '';
  }

  if (cleaned.includes('@')) {
    return cleaned;
  }

  return `${cleaned}@${DEFAULT_AUTH_EMAIL_DOMAIN}`;
}
