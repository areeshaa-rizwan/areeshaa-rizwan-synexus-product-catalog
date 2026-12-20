export function formatMinorUnits(amountMinor: number, currency = 'PKR'): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency,
      minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(amountMinor % 100 === 0 ? 0 : 2)}`;
  }
}

export function majorToMinor(value: string): number | null {
  const cleaned = value.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

export function minorToMajorInput(amountMinor: number | null | undefined): string {
  if (amountMinor === null || amountMinor === undefined) return '';
  return (amountMinor / 100).toString();
}
