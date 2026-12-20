import React from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWhatsappUrl } from '../../lib/whatsapp';
import { useSite } from '../../context/SiteContext';

export function WhatsAppButton({
  productTitle,
  productUrl,
  label = 'Inquire on WhatsApp',
  className = '',
  variant = 'outline'
}: {
  productTitle?: string;
  productUrl?: string;
  label?: string;
  className?: string;
  variant?: 'outline' | 'solid';
}) {
  const { site } = useSite();
  const href = buildWhatsappUrl(site?.whatsappNumber, {
    productTitle,
    productUrl,
    businessName: site?.businessName
  });

  // Never render a broken button when WhatsApp is not configured
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors duration-150 ${
        variant === 'solid'
          ? 'border-accent/40 bg-accent/16 text-mint hover:bg-accent/24'
          : 'border-accent/30 bg-accent/10 text-mint hover:bg-accent/18'
      } ${className}`}
    >
      <MessageCircle className="h-4 w-4 shrink-0 text-accent" />
      <span>{label}</span>
    </a>
  );
}
