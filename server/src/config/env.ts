import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isProduction = process.env.NODE_ENV === 'production';

const requiredInProduction = (name: string, value: string) => {
  if (isProduction && !value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const port = Number(process.env.PORT ?? 4600);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid port number.');
}

const mongoUri = requiredInProduction(
  'MONGODB_URI',
  (process.env.MONGODB_URI ?? '').trim(),
);

const configuredJwtSecret = requiredInProduction(
  'JWT_SECRET',
  (process.env.JWT_SECRET ?? '').trim(),
);

if (isProduction && configuredJwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

const jwtSecret =
  configuredJwtSecret ||
  crypto.randomBytes(48).toString('hex');

if (!configuredJwtSecret && !isProduction) {
  console.warn(
    '[security] JWT_SECRET is not set. A temporary development secret was generated; admin sessions will reset on restart.',
  );
}

const smtpHost = (process.env.SMTP_HOST ?? '').trim();
const smtpPort = Number((process.env.SMTP_PORT ?? '587').trim());
if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
  throw new Error('SMTP_PORT must be a valid port number.');
}

const smtpSecureRaw = (process.env.SMTP_SECURE ?? '').trim().toLowerCase();
const smtpSecure = smtpSecureRaw
  ? ['true', '1', 'yes'].includes(smtpSecureRaw)
  : smtpPort === 465;
const smtpUser = (process.env.SMTP_USER ?? '').trim();
const smtpPass = process.env.SMTP_PASS ?? '';
const mailFrom = (process.env.MAIL_FROM ?? '').trim();
const mailReplyTo = (process.env.MAIL_REPLY_TO ?? '').trim() || mailFrom;
const emailEnabled = Boolean(smtpHost && mailFrom);

if (!isProduction && smtpHost && !mailFrom) {
  console.warn(
    '[email] SMTP_HOST is set but MAIL_FROM is missing. Email notifications are disabled.',
  );
}

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(currentDir, '../..');

export const config = {
  isProduction,
  port,
  mongoUri,
  jwtSecret,
  jwtIssuer: 'ember-and-spice',
  jwtAudience: 'ember-and-spice-admin',
  jwtCustomerAudience: 'ember-and-spice-customer',
  jwtTrackingAudience: 'ember-and-spice-reservation-tracking',
  trackingTokenTtlSeconds: 24 * 60 * 60,
  adminName: (process.env.ADMIN_NAME ?? 'House Manager').trim(),
  adminEmail: (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  clientOrigin: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').trim(),
  allowMemoryDb:
    !isProduction && (process.env.ALLOW_MEMORY_DB ?? 'true') !== 'false',
  cookieName: 'es_admin_session',
  cookieMaxAgeMs: 2 * 60 * 60 * 1000,
  customerCookieName: 'es_customer_session',
  customerCookieMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  clientDistPath: path.resolve(serverRoot, '../client/dist'),
  serverRoot,
  restaurantTimeZone: 'Asia/Kolkata',
  slotCapacity: 6,
  maxPartySize: 12,
  bookingWindowDays: 90,
  minLeadTimeMinutes: 90,
  emailEnabled,
  smtpHost,
  smtpPort,
  smtpSecure,
  smtpUser,
  smtpPass,
  mailFrom,
  mailReplyTo,
} as const;

export type AppConfig = typeof config;
