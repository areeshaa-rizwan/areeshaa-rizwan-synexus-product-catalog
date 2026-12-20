export function cleanWhatsappDigits(number: string | undefined | null): string {
  if (!number) return '';
  return number.replace(/[^0-9]/g, '');
}

export function buildWhatsappUrl(
  whatsappNumber: string | undefined | null,
  options?: { productTitle?: string; productUrl?: string; businessName?: string }
): string | null {
  const digits = cleanWhatsappDigits(whatsappNumber);
  if (digits.length < 7) return null;

  let message: string;
  if (options?.productTitle) {
    const urlPart = options.productUrl ? `\nProduct Link: ${options.productUrl}` : '';
    message = `Hello${options.businessName ? ` ${options.businessName}` : ''}, I would like to inquire about "${options.productTitle}". Could you please share availability, technical details, and pricing?${urlPart}`;
  } else {
    message = `Hello${options?.businessName ? ` ${options.businessName}` : ''}, I would like to discuss your products and inquire about specifications.`;
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
