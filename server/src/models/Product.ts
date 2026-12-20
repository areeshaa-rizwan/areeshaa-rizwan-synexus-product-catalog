import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type PriceMode = 'FIXED' | 'ON_REQUEST' | 'HIDDEN';
export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'PURGED';

export interface IProductSpec {
  key: string;
  value: string;
  searchable: boolean;
}

export interface IProductImage {
  assetId: Types.ObjectId;
  altText: string;
  order: number;
  isCover: boolean;
}

export interface IProduct extends Document {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  sku?: string;
  categoryId: Types.ObjectId;
  description: string;
  brand?: string;
  specifications: IProductSpec[];
  priceMode: PriceMode;
  priceAmountMinor: number | null;
  currency: string;
  availability: AvailabilityStatus;
  images: IProductImage[];
  isFeatured: boolean;
  status: ProductStatus;
  version: number;
  publishedAt?: Date | null;
  archivedAt?: Date | null;
  purgedAt?: Date | null;
  createdBy?: Types.ObjectId | null;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const specSchema = new Schema<IProductSpec>(
  {
    key: { type: String, required: true, trim: true, maxlength: 80 },
    value: { type: String, required: true, trim: true, maxlength: 300 },
    searchable: { type: Boolean, default: true }
  },
  { _id: false }
);

const imageSchema = new Schema<IProductImage>(
  {
    assetId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', required: true },
    altText: { type: String, trim: true, maxlength: 300, default: '' },
    order: { type: Number, required: true, min: 0, max: 50, default: 0 },
    isCover: { type: Boolean, default: false }
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 140 },
    sku: { type: String, trim: true, maxlength: 80 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    description: { type: String, trim: true, maxlength: 10000, default: '' },
    brand: { type: String, trim: true, maxlength: 100, default: '' },
    specifications: { type: [specSchema], default: [] },
    priceMode: { type: String, enum: ['FIXED', 'ON_REQUEST', 'HIDDEN'], required: true, default: 'ON_REQUEST' },
    priceAmountMinor: { type: Number, default: null, min: 0 },
    currency: { type: String, uppercase: true, trim: true, default: 'PKR', minlength: 3, maxlength: 3 },
    availability: { type: String, enum: ['AVAILABLE', 'UNAVAILABLE', 'ON_REQUEST'], default: 'AVAILABLE' },
    images: { type: [imageSchema], default: [] },
    isFeatured: { type: Boolean, default: false },
    status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED', 'PURGED'], default: 'DRAFT' },
    version: { type: Number, required: true, default: 1, min: 1 },
    publishedAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },
    purgedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

// Partial unique index on SKU (only when sku is stored as a string; empty SKUs are unset)
productSchema.index(
  { sku: 1 },
  {
    unique: true,
    partialFilterExpression: { sku: { $type: 'string' } }
  }
);

productSchema.index({ status: 1, publishedAt: -1 });
productSchema.index({ status: 1, isFeatured: -1, publishedAt: -1 });
productSchema.index({ status: 1, categoryId: 1, publishedAt: -1 });
productSchema.index({ status: 1, availability: 1 });
productSchema.index({ status: 1, priceMode: 1, priceAmountMinor: 1 });
productSchema.index({ 'images.assetId': 1 });

export const Product = mongoose.model<IProduct>('Product', productSchema);
