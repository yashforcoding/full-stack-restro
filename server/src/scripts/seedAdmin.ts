import 'dotenv/config';
import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { hashPassword } from '../utils/auth.js';

async function main() {
  const email = (process.argv[2] ?? config.adminEmail).trim().toLowerCase();
  const password = process.argv[3] ?? config.adminPassword;
  const name = (process.argv[4] ?? config.adminName).trim();

  if (!email || !password) {
    console.error(
      'Usage: npm run seed:admin -- <email> <password> [name]\nOr set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env.',
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('The administrator password must be at least 8 characters.');
    process.exit(1);
  }

  if (!config.mongoUri) {
    console.error('MONGODB_URI is required to seed a persistent administrator.');
    process.exit(1);
  }

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  const passwordHash = await hashPassword(password);
  await Admin.findOneAndUpdate(
    { email },
    { $set: { name, email, passwordHash, role: 'admin' } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  console.log(`Administrator ready: ${email}`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error('Could not seed administrator:', error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
