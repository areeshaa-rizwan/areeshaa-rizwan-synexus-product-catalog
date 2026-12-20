import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

let transactionsSupported: boolean | null = null;

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<void> {
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    autoIndex: !env.isProduction,
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000
  });

  logger.info('MongoDB connected', { host: mongoose.connection.host, db: mongoose.connection.name });
  transactionsSupported = null;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  transactionsSupported = null;
}

/**
 * Checks whether the connected MongoDB deployment supports multi-document transactions
 * (replica set or mongos). Caches the result for the lifetime of the connection.
 */
export async function supportsTransactions(): Promise<boolean> {
  if (transactionsSupported !== null) return transactionsSupported;
  try {
    const admin = mongoose.connection.db?.admin();
    if (!admin) return false;
    const hello = await admin.command({ hello: 1 });
    transactionsSupported = Boolean(hello.setName || hello.msg === 'isdbgrid');
    return transactionsSupported;
  } catch {
    transactionsSupported = false;
    return false;
  }
}

/**
 * Executes a callback inside a MongoDB transaction when supported (replica set / Atlas).
 * Falls back cleanly on standalone MongoDB instances so local development remains operable.
 */
export async function runInTransaction<T>(
  fn: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  const canTx = await supportsTransactions();
  if (!canTx) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
