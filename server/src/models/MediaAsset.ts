import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type MediaProvider = 'cloudinary' | 'local_seed';
export type MediaStatus = 'READY' | 'PENDING_DELETE' | 'DELETED';

export interface IMediaAsset extends Document {
  _id: Types.ObjectId;
  provider: MediaProvider;
  publicId: string;
  secureUrl: string;
  format: 'jpeg' | 'png' | 'webp';
  bytes: number;
  width: number;
  height: number;
  originalFilename: string;
  defaultAltText: string;
  status: MediaStatus;
  uploadedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const mediaAssetSchema = new Schema<IMediaAsset>(
  {
    provider: { type: String, enum: ['cloudinary', 'local_seed'], required: true, default: 'cloudinary' },
    publicId: { type: String, required: true, unique: true, trim: true, maxlength: 300 },
    secureUrl: { type: String, required: true, trim: true, maxlength: 1000 },
    format: { type: String, enum: ['jpeg', 'png', 'webp'], required: true },
    bytes: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
    width: { type: Number, required: true, min: 1, max: 8000 },
    height: { type: Number, required: true, min: 1, max: 8000 },
    originalFilename: { type: String, trim: true, maxlength: 255, default: '' },
    defaultAltText: { type: String, trim: true, maxlength: 300, default: '' },
    status: { type: String, enum: ['READY', 'PENDING_DELETE', 'DELETED'], default: 'READY' },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

mediaAssetSchema.index({ status: 1, createdAt: -1 });

export const MediaAsset = mongoose.model<IMediaAsset>('MediaAsset', mediaAssetSchema);
