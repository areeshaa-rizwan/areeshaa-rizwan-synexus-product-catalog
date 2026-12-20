import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type InquiryStatus = 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'SPAM';

export interface IInternalNote {
  _id: Types.ObjectId;
  body: string;
  authorId: Types.ObjectId;
  authorName: string;
  createdAt: Date;
}

export interface IInquiry extends Document {
  _id: Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  productId?: Types.ObjectId | null;
  productTitleSnapshot?: string;
  productSlugSnapshot?: string;
  message: string;
  status: InquiryStatus;
  internalNotes: IInternalNote[];
  idempotencyKey?: string;
  privacyAcceptedAt: Date;
  sourceIpHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const internalNoteSchema = new Schema<IInternalNote>(
  {
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true, trim: true, maxlength: 120 },
    createdAt: { type: Date, default: () => new Date() }
  },
  { _id: true }
);

const inquirySchema = new Schema<IInquiry>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, lowercase: true, trim: true, maxlength: 180 },
    phone: { type: String, trim: true, maxlength: 50 },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    productTitleSnapshot: { type: String, trim: true, maxlength: 180, default: '' },
    productSlugSnapshot: { type: String, trim: true, maxlength: 140, default: '' },
    message: { type: String, required: true, trim: true, minlength: 5, maxlength: 4000 },
    status: { type: String, enum: ['NEW', 'IN_PROGRESS', 'RESOLVED', 'SPAM'], default: 'NEW' },
    internalNotes: { type: [internalNoteSchema], default: [] },
    idempotencyKey: { type: String, trim: true, maxlength: 128 },
    privacyAcceptedAt: { type: Date, required: true },
    sourceIpHash: { type: String, default: 'unknown' }
  },
  { timestamps: true }
);

inquirySchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
inquirySchema.index({ status: 1, createdAt: -1 });
inquirySchema.index({ productId: 1 });
inquirySchema.index({ sourceIpHash: 1, createdAt: -1 });

export const Inquiry = mongoose.model<IInquiry>('Inquiry', inquirySchema);
