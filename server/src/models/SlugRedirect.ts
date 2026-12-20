import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type SlugEntityType = 'PRODUCT' | 'CATEGORY';

export interface ISlugRedirect extends Document {
  _id: Types.ObjectId;
  entityType: SlugEntityType;
  oldSlug: string;
  newSlug: string;
  entityId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const slugRedirectSchema = new Schema<ISlugRedirect>(
  {
    entityType: { type: String, enum: ['PRODUCT', 'CATEGORY'], required: true },
    oldSlug: { type: String, required: true, lowercase: true, trim: true, maxlength: 140 },
    newSlug: { type: String, required: true, lowercase: true, trim: true, maxlength: 140 },
    entityId: { type: Schema.Types.ObjectId, required: true }
  },
  { timestamps: true }
);

slugRedirectSchema.index({ entityType: 1, oldSlug: 1 }, { unique: true });
slugRedirectSchema.index({ entityId: 1 });

export const SlugRedirect = mongoose.model<ISlugRedirect>('SlugRedirect', slugRedirectSchema);
