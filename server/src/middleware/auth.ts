import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env.js';
import { getStore } from '../store/index.js';
import {
  clearAuthCookieOptions,
  clearCustomerAuthCookieOptions,
  verifyAdminToken,
  verifyCustomerToken,
} from '../utils/auth.js';
import { ApiError } from '../utils/errors.js';

export async function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[config.cookieName] as string | undefined;
    if (!token) {
      throw new ApiError(
        401,
        'Your session has expired. Please sign in again.',
        'unauthorized',
      );
    }

    const payload = verifyAdminToken(token);
    if (!payload) {
      throw new ApiError(
        401,
        'Your session has expired. Please sign in again.',
        'unauthorized',
      );
    }

    const admin = await getStore().findAdminById(payload.sub);
    if (!admin || admin.email !== payload.email) {
      throw new ApiError(
        401,
        'Your session has expired. Please sign in again.',
        'unauthorized',
      );
    }

    req.admin = admin;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      // Clear an invalid cookie so the browser does not keep retrying it.
      _res.clearCookie(config.cookieName, clearAuthCookieOptions(req));
      next(error);
      return;
    }
    next(error);
  }
}

/**
 * Customer authentication is completely independent from admin authentication:
 * it reads its own cookie, verifies a customer-scoped token and reloads the
 * account from the customers collection. An admin token can never satisfy it.
 */
export async function requireCustomer(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[config.customerCookieName] as string | undefined;
    if (!token) {
      throw new ApiError(
        401,
        'Please sign in to access your account.',
        'unauthorized',
      );
    }

    const payload = verifyCustomerToken(token);
    if (!payload) {
      throw new ApiError(
        401,
        'Your session has expired. Please sign in again.',
        'unauthorized',
      );
    }

    const customer = await getStore().findCustomerById(payload.sub);
    if (!customer || customer.email !== payload.email) {
      throw new ApiError(
        401,
        'Your session has expired. Please sign in again.',
        'unauthorized',
      );
    }

    req.customer = customer;
    next();
  } catch (error) {
    if (error instanceof ApiError) {
      res.clearCookie(
        config.customerCookieName,
        clearCustomerAuthCookieOptions(req),
      );
      next(error);
      return;
    }
    next(error);
  }
}

/**
 * Attaches the signed-in customer when a valid customer session exists, and
 * otherwise continues as a guest. Used for the public reservation endpoint so
 * new bookings can be linked to a verified account without requiring sign-in.
 */
export async function attachCustomer(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[config.customerCookieName] as string | undefined;
    if (!token) {
      next();
      return;
    }

    const payload = verifyCustomerToken(token);
    if (!payload) {
      res.clearCookie(
        config.customerCookieName,
        clearCustomerAuthCookieOptions(req),
      );
      next();
      return;
    }

    const customer = await getStore().findCustomerById(payload.sub);
    if (!customer || customer.email !== payload.email) {
      res.clearCookie(
        config.customerCookieName,
        clearCustomerAuthCookieOptions(req),
      );
      next();
      return;
    }

    req.customer = customer;
    next();
  } catch {
    // A malformed session must never block a public guest reservation.
    next();
  }
}
