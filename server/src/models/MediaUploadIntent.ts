import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type UploadIntentStatus = 'PENDING' | 'COMPLETED' | 'EXPIRED' | 'REJECTED';

export interface IMediaUploadIntent extends Document {
  _id: Types.ObjectId;
  publicId: string;
  folder: string;
  originalFilename: string;
  allowedFormats: string[];
  maxBytes: number;
  status: UploadIntentStatus;
  rejectionReason?: string | null;
  assetId?: Types.ObjectId | null;
  createdBy: Types.ObjectId;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const mediaUploadIntentSchema = new Schema<IMediaUploadIntent>(
  {
    publicId: { type: String, required: true, unique: true, trim: true },
    folder: { type: String, required: true, trim: true },
    originalFilename: { type: String, trim: true, maxlength: 255, default: '' },
    allowedFormats: { type: [String], default: ['jpg', 'jpeg', 'png', 'webp'] },
    maxBytes: { type: Number, required: true, default: 5 * 1024 * 1024 },
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'EXPIRED', 'REJECTED'],
      default: 'PENDING'
    },
    rejectionReason: { type: String, default: null },
    assetId: { type: Schema.Types.ObjectId, ref: 'MediaAsset', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

mediaUploadIntentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });
mediaUploadIntentSchema.index({ createdBy: 1, status: 1 });

export const MediaUploadIntent = mongoose.model<IMediaUploadIntent>(
  'MediaUploadIntent',
  mediaUploadIntentSchema
);
