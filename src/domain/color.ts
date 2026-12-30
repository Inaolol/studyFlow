export const DEFAULT_SUBJECT_COLOR = '#888888';

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function isSafeColor(value: string): boolean {
  return HEX_COLOR_RE.test(value);
}

export function sanitizeColor(value: string, fallback = DEFAULT_SUBJECT_COLOR): string {
  const trimmed = value.trim();
  return isSafeColor(trimmed) ? trimmed : fallback;
}
