import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type OutboxJobType =
  | 'CLOUDINARY_DELETE'
  | 'INQUIRY_EMAIL'
  | 'INVITE_EMAIL'
  | 'RESET_EMAIL';

export type OutboxJobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'SKIPPED';

export interface IOutboxJob extends Document {
  _id: Types.ObjectId;
  type: OutboxJobType;
  payload: Record<string, unknown>;
  status: OutboxJobStatus;
  attempts: number;
  maxAttempts: number;
  nextRunAt: Date;
  leaseUntil?: Date | null;
  lastError?: string | null;
  completedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const outboxJobSchema = new Schema<IOutboxJob>(
  {
    type: {
      type: String,
      enum: ['CLOUDINARY_DELETE', 'INQUIRY_EMAIL', 'INVITE_EMAIL', 'RESET_EMAIL'],
      required: true
    },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'SKIPPED'],
      default: 'PENDING'
    },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 5, min: 1, max: 20 },
    nextRunAt: { type: Date, default: () => new Date() },
    leaseUntil: { type: Date, default: null },
    lastError: { type: String, default: null },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

outboxJobSchema.index({ status: 1, nextRunAt: 1 });
outboxJobSchema.index({ type: 1, status: 1 });

export const OutboxJob = mongoose.model<IOutboxJob>('OutboxJob', outboxJobSchema);
