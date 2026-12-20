import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICategory extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  imageId?: Types.ObjectId | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    imageId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    displayOrder: { type: Number, default: 0, min: 0, max: 10000 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

categorySchema.index({ isActive: 1, displayOrder: 1, name: 1 });

export const Category = mongoose.model<ICategory>('Category', categorySchema);
