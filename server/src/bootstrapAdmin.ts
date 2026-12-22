import { config } from './config/env.js';
import { getStore } from './store/index.js';
import { hashPassword } from './utils/auth.js';

/**
 * Provision the first administrator from environment variables when the
 * database has no matching account. Existing accounts are never overwritten.
 */
export async function ensureAdminFromEnv(): Promise<void> {
  const store = getStore();

  if (config.adminEmail) {
    const existing = await store.findAdminByEmail(config.adminEmail);
    if (existing) {
      console.log(`[auth] Administrator account ready: ${config.adminEmail}`);
      return;
    }
  }

  if (!config.adminEmail || !config.adminPassword) {
    const message =
      'No administrator account exists. Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env to provision the first admin.';
    if (config.isProduction || store.mode === 'memory') {
      throw new Error(message);
    }
    console.warn(`[auth] ${message}`);
    return;
  }

  if (config.adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters.');
  }

  const passwordHash = await hashPassword(config.adminPassword);
  await store.createAdmin({
    name: config.adminName,
    email: config.adminEmail,
    passwordHash,
  });
  console.log(`[auth] Administrator provisioned: ${config.adminEmail}`);
}
