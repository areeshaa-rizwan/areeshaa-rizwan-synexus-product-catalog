export type PriceMode = 'FIXED' | 'ON_REQUEST' | 'HIDDEN';
export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'PURGED';
export type UserRole = 'EDITOR' | 'OWNER';
export type UserStatus = 'ACTIVE' | 'INVITED' | 'DISABLED';
export type InquiryStatus = 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'SPAM';

export interface MediaAssetDTO {
  id: string;
  url: string;
  format: string;
  width: number;
  height: number;
  altText: string;
}

export interface AdminMediaAssetDTO extends MediaAssetDTO {
  provider: string;
  publicId: string;
  bytes: number;
  originalFilename: string;
  defaultAltText: string;
  status: string;
  referenceCount?: number;
  createdAt: string;
}

export interface PublicCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: MediaAssetDTO | null;
  displayOrder: number;
  productCount?: number;
}

export interface AdminCategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageId: string | null;
  image: AdminMediaAssetDTO | null;
  displayOrder: number;
  isActive: boolean;
  dependencies: {
    total: number;
    published: number;
    draft: number;
    archived: number;
  };
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ProductSpec {
  key: string;
  value: string;
  searchable?: boolean;
}

export interface PublicProductDTO {
  id: string;
  title: string;
  slug: string;
  sku: string | null;
  brand: string;
  description: string;
  category: { id: string; name: string; slug: string } | null;
  specifications: Array<{ key: string; value: string }>;
  priceMode: PriceMode;
  priceDisplay: string | null;
  priceAmountMinor?: number;
  currency?: string;
  availability: AvailabilityStatus;
  coverImage: MediaAssetDTO | null;
  images: Array<MediaAssetDTO & { order: number; isCover: boolean }>;
  isFeatured: boolean;
  publishedAt: string | null;
}

export interface AdminProductImage {
  assetId: string;
  url: string;
  provider?: string;
  format?: string;
  width?: number;
  height?: number;
  assetStatus?: string;
  altText: string;
  order: number;
  isCover: boolean;
}

export interface AdminProductDTO {
  id: string;
  title: string;
  slug: string;
  sku: string;
  categoryId: string;
  category: { id: string; name: string; slug: string; isActive: boolean } | null;
  description: string;
  brand: string;
  specifications: Array<{ key: string; value: string; searchable: boolean }>;
  priceMode: PriceMode;
  priceAmountMinor: number | null;
  currency: string;
  availability: AvailabilityStatus;
  images: AdminProductImage[];
  coverImage: AdminProductImage | null;
  isFeatured: boolean;
  status: ProductStatus;
  version: number;
  publishedAt: string | null;
  archivedAt: string | null;
  purgedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface SocialLinks {
  linkedin: string;
  github: string;
  x: string;
  facebook: string;
  instagram: string;
  youtube: string;
}

export interface PublicSiteDTO {
  businessName: string;
  tagline: string;
  logo: MediaAssetDTO | null;
  companyDescription: string;
  address: string;
  phone: string;
  publicEmail: string;
  whatsappNumber: string;
  businessHours: string;
  socialLinks: SocialLinks;
  homepageHeadline: string;
  homepageSubheadline: string;
  homepageBanner: MediaAssetDTO | null;
  featuredProducts: PublicProductDTO[];
  aboutTitle: string;
  aboutContent: string;
  contactIntro: string;
  defaultCurrency: string;
  seo: {
    defaultTitle: string;
    titleTemplate: string;
    defaultDescription: string;
    siteUrl: string;
    ogImage: MediaAssetDTO | null;
  };
}

export interface AdminSettingsDTO {
  id: string;
  businessName: string;
  tagline: string;
  logoAssetId: string | null;
  logo: MediaAssetDTO | null;
  companyDescription: string;
  address: string;
  phone: string;
  publicEmail: string;
  whatsappNumber: string;
  businessHours: string;
  socialLinks: SocialLinks;
  homepageHeadline: string;
  homepageSubheadline: string;
  homepageBannerAssetId: string | null;
  homepageBanner: MediaAssetDTO | null;
  featuredProductIds: string[];
  aboutTitle: string;
  aboutContent: string;
  contactIntro: string;
  defaultCurrency: string;
  seoDefaultTitle: string;
  seoTitleTemplate: string;
  seoDefaultDescription: string;
  seoSiteUrl: string;
  seoOgImageAssetId: string | null;
  seoOgImage: MediaAssetDTO | null;
  captchaEnabled: boolean;
  captchaEscalationThreshold: number;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface InternalNoteDTO {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string | null;
}

export interface InquiryDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  productId: string | null;
  productTitleSnapshot: string;
  productSlugSnapshot: string;
  message: string;
  status: InquiryStatus;
  internalNotes: InternalNoteDTO[];
  privacyAcceptedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AuditLogDTO {
  id: string;
  actorId: string | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  requestId?: string;
  metadata: Record<string, unknown>;
  createdAt: string | null;
}

export interface DashboardDTO {
  stats: {
    totalProducts: number;
    publishedProducts: number;
    draftProducts: number;
    archivedProducts: number;
    totalCategories: number;
    newInquiries: number;
    totalInquiries: number;
  };
  integrations: {
    cloudinaryConfigured: boolean;
    smtpConfigured: boolean;
    captchaConfigured: boolean;
  };
  recentActivity: AuditLogDTO[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
