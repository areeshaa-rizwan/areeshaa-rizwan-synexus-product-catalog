import { Badge } from '../ui';
import type { AvailabilityStatus, InquiryStatus, ProductStatus, UserStatus } from '../../types/api';

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const map: Record<ProductStatus, { label: string; tone: 'emerald' | 'amber' | 'slate' | 'rose' }> = {
    PUBLISHED: { label: 'Published', tone: 'emerald' },
    DRAFT: { label: 'Draft', tone: 'amber' },
    ARCHIVED: { label: 'Archived', tone: 'slate' },
    PURGED: { label: 'Purged', tone: 'rose' }
  };
  const cfg = map[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const map: Record<AvailabilityStatus, { label: string; tone: 'emerald' | 'amber' | 'rose' }> = {
    AVAILABLE: { label: 'Available', tone: 'emerald' },
    ON_REQUEST: { label: 'On Request', tone: 'amber' },
    UNAVAILABLE: { label: 'Unavailable', tone: 'rose' }
  };
  const cfg = map[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function InquiryStatusBadge({ status }: { status: InquiryStatus }) {
  const map: Record<InquiryStatus, { label: string; tone: 'teal' | 'amber' | 'emerald' | 'rose' }> = {
    NEW: { label: 'New', tone: 'teal' },
    IN_PROGRESS: { label: 'In Progress', tone: 'amber' },
    RESOLVED: { label: 'Resolved', tone: 'emerald' },
    SPAM: { label: 'Spam', tone: 'rose' }
  };
  const cfg = map[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const map: Record<UserStatus, { label: string; tone: 'emerald' | 'amber' | 'slate' }> = {
    ACTIVE: { label: 'Active', tone: 'emerald' },
    INVITED: { label: 'Invited', tone: 'amber' },
    DISABLED: { label: 'Disabled', tone: 'slate' }
  };
  const cfg = map[status];
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}
