import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type UserRole = 'EDITOR' | 'OWNER';
export type UserStatus = 'ACTIVE' | 'INVITED' | 'DISABLED';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  mfaEnabled: boolean;
  mfaSecretEncrypted?: string | null;
  mfaPendingSecretEncrypted?: string | null;
  lastLoginAt?: Date | null;
  invitedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['EDITOR', 'OWNER'], required: true, default: 'EDITOR' },
    status: { type: String, enum: ['ACTIVE', 'INVITED', 'DISABLED'], required: true, default: 'ACTIVE' },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecretEncrypted: { type: String, default: null, select: false },
    mfaPendingSecretEncrypted: { type: String, default: null, select: false },
    lastLoginAt: { type: Date, default: null },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
