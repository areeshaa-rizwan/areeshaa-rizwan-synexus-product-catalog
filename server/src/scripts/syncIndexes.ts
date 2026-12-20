import { connectDatabase, disconnectDatabase } from '../config/db.js';
import {
  AuditLog,
  Category,
  Inquiry,
  MediaAsset,
  MediaUploadIntent,
  OutboxJob,
  Product,
  Session,
  SiteSettings,
  SlugRedirect,
  Token,
  User
} from '../models/index.js';

async function syncAllIndexes() {
  await connectDatabase();
  const models = [
    User,
    Session,
    Token,
    MediaAsset,
    MediaUploadIntent,
    Category,
    Product,
    SiteSettings,
    Inquiry,
    AuditLog,
    OutboxJob,
    SlugRedirect
  ];

  for (const model of models) {
    await model.syncIndexes();
    console.log(`Synced indexes for ${model.modelName}`);
  }

  await disconnectDatabase();
  console.log('All MongoDB indexes synchronized.');
}

syncAllIndexes().catch(async (err) => {
  console.error('Index sync failed:', err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
