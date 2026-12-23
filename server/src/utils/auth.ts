import bcrypt from 'bcryptjs';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { Request } from 'express';
import { config } from '../config/env.js';
import type { AdminRecord, CustomerRecord } from '../store/types.js';

const BCRYPT_ROUNDS = 12;

export type AdminTokenPayload = {
  sub: string;
  email: string;
  role: 'admin';
};

export type CustomerTokenPayload = {
  sub: string;
  email: string;
  role: 'customer';
};

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAdminToken(admin: AdminRecord): string {
  const payload: AdminTokenPayload = {
    sub: admin.id,
    email: admin.email,
    role: 'admin',
  };
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: '2h',
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
  });
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, {
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
    });
    if (
      typeof payload === 'string' ||
      !payload.sub ||
      payload.role !== 'admin' ||
      typeof (payload as JwtPayload).email !== 'string'
    ) {
      return null;
    }
    return {
      sub: String(payload.sub),
      email: String((payload as JwtPayload).email),
      role: 'admin',
    };
  } catch {
    return null;
  }
}

export function signCustomerToken(customer: CustomerRecord): string {
  const payload: CustomerTokenPayload = {
    sub: customer.id,
    email: customer.email,
    role: 'customer',
  };
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: '7d',
    issuer: config.jwtIssuer,
    audience: config.jwtCustomerAudience,
  });
}

export function verifyCustomerToken(token: string): CustomerTokenPayload | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, {
      issuer: config.jwtIssuer,
      audience: config.jwtCustomerAudience,
    });
    if (
      typeof payload === 'string' ||
      !payload.sub ||
      payload.role !== 'customer' ||
      typeof (payload as JwtPayload).email !== 'string'
    ) {
      return null;
    }
    return {
      sub: String(payload.sub),
      email: String((payload as JwtPayload).email),
      role: 'customer',
    };
  } catch {
    return null;
  }
}

export function authCookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: req.secure,
    path: '/',
    maxAge: config.cookieMaxAgeMs,
  };
}

export function clearAuthCookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: req.secure,
    path: '/',
  };
}

export function customerAuthCookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: req.secure,
    path: '/',
    maxAge: config.customerCookieMaxAgeMs,
  };
}

export function clearCustomerAuthCookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: req.secure,
    path: '/',
  };
}
