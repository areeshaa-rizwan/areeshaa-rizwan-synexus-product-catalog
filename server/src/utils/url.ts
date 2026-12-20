export function isSafeHttpUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/')) {
    return !value.startsWith('//') && !value.includes('\\');
  }
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeWhatsappNumber(value: string): string {
  return value.replace(/[^0-9]/g, '');
}
