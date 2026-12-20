import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type TokenType = 'INVITE' | 'PASSWORD_RESET';

export interface IToken extends Document {
  _id: Types.ObjectId;
  type: TokenType;
  userId?: Types.ObjectId | null;
  email: string;
  name?: string;
  role?: 'EDITOR' | 'OWNER';
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date | null;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const tokenSchema = new Schema<IToken>(
  {
    type: { type: String, enum: ['INVITE', 'PASSWORD_RESET'], required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, trim: true, maxlength: 120 },
    role: { type: String, enum: ['EDITOR', 'OWNER'] },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

tokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
tokenSchema.index({ email: 1, type: 1, usedAt: 1 });

export const Token = mongoose.model<IToken>('Token', tokenSchema);
