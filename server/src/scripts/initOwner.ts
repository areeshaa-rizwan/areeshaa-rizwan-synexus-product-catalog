import readline from 'readline';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/index.js';
import { hashPassword } from '../services/auth.service.js';
import { recordAudit } from '../services/audit.service.js';

function getArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function run() {
  await connectDatabase();

  const existingOwner = await User.findOne({ role: 'OWNER', status: 'ACTIVE' }).lean();
  if (existingOwner && !process.argv.includes('--force-check')) {
    console.error(`An active Owner account already exists (${existingOwner.email}).`);
    console.error('This one-time setup command refuses to create a duplicate bootstrap Owner.');
    await disconnectDatabase();
    process.exit(1);
  }

  const name = getArg('name') || process.env.OWNER_NAME || (await prompt('Owner full name: '));
  const email = (getArg('email') || process.env.OWNER_EMAIL || (await prompt('Owner email: ')))
    .toLowerCase()
    .trim();
  const password = getArg('password') || process.env.OWNER_PASSWORD || (await prompt('Owner password (min 12 chars, letter + number): '));

  if (!name || name.length < 2) {
    console.error('Error: Name must be at least 2 characters.');
    process.exit(1);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Error: Please provide a valid email address.');
    process.exit(1);
  }
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    console.error('Error: Password must be at least 12 characters with at least one letter and one number.');
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
  const owner = await User.create({
    name,
    email,
    passwordHash,
    role: 'OWNER',
    status: 'ACTIVE'
  });

  await recordAudit({
    actor: owner,
    action: 'OWNER_BOOTSTRAPPED',
    resourceType: 'USER',
    resourceId: String(owner._id),
    summary: `Initialized first Owner account (${owner.email}).`
  });

  console.log(`Owner account created successfully: ${owner.email}`);
  console.log('Reminder: Sign in to /admin/security to enable MFA before production launch.');
  await disconnectDatabase();
}

run().catch(async (err) => {
  console.error('Failed to initialize owner:', err);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
