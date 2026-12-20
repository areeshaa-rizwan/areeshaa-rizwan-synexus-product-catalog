import { describe, expect, it } from 'vitest';
import { buildWhatsappUrl, cleanWhatsappDigits } from './whatsapp';

describe('WhatsApp URL helper', () => {
  it('returns null when WhatsApp number is not configured', () => {
    expect(buildWhatsappUrl('')).toBeNull();
    expect(buildWhatsappUrl(undefined)).toBeNull();
    expect(buildWhatsappUrl('123')).toBeNull();
  });

  it('encodes product name and URL into wa.me link', () => {
    expect(cleanWhatsappDigits('+92 300-1234567')).toBe('923001234567');
    const url = buildWhatsappUrl('+92 300-1234567', {
      businessName: 'Synexus Softwares',
      productTitle: 'Core ERP',
      productUrl: 'https://example.com/products/core-erp'
    });
    expect(url).toContain('https://wa.me/923001234567?text=');
    expect(decodeURIComponent(url!)).toContain('Core ERP');
    expect(decodeURIComponent(url!)).toContain('https://example.com/products/core-erp');
  });
});
