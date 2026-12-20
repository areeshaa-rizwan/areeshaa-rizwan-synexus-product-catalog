import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISocialLinks {
  linkedin?: string;
  github?: string;
  x?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
}

export interface ISiteSettings extends Document {
  _id: Types.ObjectId;
  key: 'default';
  businessName: string;
  tagline: string;
  logoAssetId?: Types.ObjectId | null;
  companyDescription: string;
  address: string;
  phone: string;
  publicEmail: string;
  whatsappNumber: string;
  businessHours: string;
  socialLinks: ISocialLinks;
  homepageHeadline: string;
  homepageSubheadline: string;
  homepageBannerAssetId?: Types.ObjectId | null;
  featuredProductIds: Types.ObjectId[];
  aboutTitle: string;
  aboutContent: string;
  contactIntro: string;
  defaultCurrency: string;
  seoDefaultTitle: string;
  seoTitleTemplate: string;
  seoDefaultDescription: string;
  seoSiteUrl: string;
  seoOgImageAssetId?: Types.ObjectId | null;
  captchaEnabled: boolean;
  captchaEscalationThreshold: number;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    businessName: { type: String, required: true, trim: true, default: 'Synexus Softwares', maxlength: 120 },
    tagline: {
      type: String,
      trim: true,
      default: 'Reliable software systems built for modern teams.',
      maxlength: 200
    },
    logoAssetId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    companyDescription: {
      type: String,
      trim: true,
      default:
        'Synexus Softwares designs and delivers focused software products, operational platforms, and developer infrastructure for growing businesses.',
      maxlength: 2000
    },
    address: { type: String, trim: true, default: '', maxlength: 400 },
    phone: { type: String, trim: true, default: '', maxlength: 60 },
    publicEmail: { type: String, trim: true, default: '', maxlength: 180 },
    whatsappNumber: { type: String, trim: true, default: '', maxlength: 40 },
    businessHours: { type: String, trim: true, default: '', maxlength: 300 },
    socialLinks: {
      type: new Schema<ISocialLinks>(
        {
          linkedin: { type: String, trim: true, default: '', maxlength: 300 },
          github: { type: String, trim: true, default: '', maxlength: 300 },
          x: { type: String, trim: true, default: '', maxlength: 300 },
          facebook: { type: String, trim: true, default: '', maxlength: 300 },
          instagram: { type: String, trim: true, default: '', maxlength: 300 },
          youtube: { type: String, trim: true, default: '', maxlength: 300 }
        },
        { _id: false }
      ),
      default: () => ({})
    },
    homepageHeadline: {
      type: String,
      trim: true,
      default: 'Structured software products for teams that value reliability.',
      maxlength: 200
    },
    homepageSubheadline: {
      type: String,
      trim: true,
      default:
        'Browse our catalog of enterprise applications, cloud utilities, and technical platforms. Reach out directly for specifications, licensing, or deployment guidance.',
      maxlength: 500
    },
    homepageBannerAssetId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    featuredProductIds: { type: [{ type: Schema.Types.ObjectId, ref: 'Product' }], default: [] },
    aboutTitle: { type: String, trim: true, default: 'About Synexus Softwares', maxlength: 180 },
    aboutContent: {
      type: String,
      trim: true,
      default:
        'Synexus Softwares builds practical digital systems tailored for business operations, engineering productivity, and secure data management. Rather than pushing one-size-fits-all subscriptions, we work directly with teams to match the right product configuration to their requirements.\n\nEvery product in this catalog includes technical specifications, deployment notes, and direct access to our team for inquiries.',
      maxlength: 10000
    },
    contactIntro: {
      type: String,
      trim: true,
      default:
        'Have a question about a specific product, licensing model, or deployment timeline? Send us an inquiry and our team will respond directly.',
      maxlength: 1000
    },
    defaultCurrency: { type: String, uppercase: true, trim: true, default: 'PKR', minlength: 3, maxlength: 3 },
    seoDefaultTitle: { type: String, trim: true, default: 'Synexus Softwares — Product Catalog', maxlength: 160 },
    seoTitleTemplate: { type: String, trim: true, default: '%s | Synexus Softwares', maxlength: 120 },
    seoDefaultDescription: {
      type: String,
      trim: true,
      default:
        'Explore software products, developer platforms, and cloud systems from Synexus Softwares. Request specifications or pricing directly.',
      maxlength: 320
    },
    seoSiteUrl: { type: String, trim: true, default: '', maxlength: 300 },
    seoOgImageAssetId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    captchaEnabled: { type: Boolean, default: false },
    captchaEscalationThreshold: { type: Number, default: 3, min: 1, max: 100 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

export const SiteSettings = mongoose.model<ISiteSettings>('SiteSettings', siteSettingsSchema);
