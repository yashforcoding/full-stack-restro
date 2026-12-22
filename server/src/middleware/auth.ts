import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env.js';
import { getStore } from '../store/index.js';
import { clearAuthCookieOptions, verifyAdminToken } from '../utils/auth.js';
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
