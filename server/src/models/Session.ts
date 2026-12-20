import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  mfaVerified: boolean;
  ipHash: string;
  userAgent: string;
  expiresAt: Date;
  revokedAt?: Date | null;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    mfaVerified: { type: Boolean, default: false },
    ipHash: { type: String, default: 'unknown' },
    userAgent: { type: String, default: '', maxlength: 512 },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: () => new Date() }
  },
  { timestamps: true }
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, revokedAt: 1 });

export const Session = mongoose.model<ISession>('Session', sessionSchema);
