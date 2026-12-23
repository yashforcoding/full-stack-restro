import { Router } from 'express';
import { config } from '../config/env.js';
import { requireAdmin } from '../middleware/auth.js';
import { crmWriteLimiter, loginLimiter } from '../middleware/rateLimits.js';
import { notifyReservationStatusChange } from '../services/reservationNotifications.js';
import { getStore } from '../store/index.js';
import {
  authCookieOptions,
  clearAuthCookieOptions,
  signAdminToken,
  verifyPassword,
} from '../utils/auth.js';
import { asyncHandler, ApiError, zodDetails } from '../utils/errors.js';
import {
  adminLoginSchema,
  adminReservationsQuerySchema,
  reservationAttendanceSchema,
  updateStatusSchema,
} from '../validation/schemas.js';

export const adminRouter = Router();

adminRouter.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: 'Please check your email and password.',
        code: 'validation_error',
        errors: zodDetails(parsed.error),
      });
      return;
    }

    const store = getStore();
    const admin = await store.findAdminByEmail(parsed.data.email);
    const passwordMatches = admin
      ? await verifyPassword(parsed.data.password, admin.passwordHash)
      : false;

    if (!admin || !passwordMatches) {
      throw new ApiError(
        401,
        'Invalid email or password.',
        'invalid_credentials',
      );
    }

    const token = signAdminToken(admin);
    res.cookie(config.cookieName, token, authCookieOptions(req));
    await store.updateAdminLastLogin(admin.id);

    res.json({
      success: true,
      data: {
        admin: {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
        },
      },
    });
  }),
);

adminRouter.post('/logout', (req, res) => {
  res.clearCookie(config.cookieName, clearAuthCookieOptions(req));
  res.json({ success: true, message: 'Signed out.' });
});

adminRouter.get(
  '/me',
  requireAdmin,
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: { admin: req.admin } });
  }),
);

adminRouter.get(
  '/stats',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const stats = await getStore().getStats();
    res.json({ success: true, data: { stats } });
  }),
);

adminRouter.get(
  '/reservations',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = adminReservationsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: 'Those filters are not valid.',
        code: 'validation_error',
        errors: zodDetails(parsed.error),
      });
      return;
    }

    const result = await getStore().listReservations(parsed.data);
    res.json({ success: true, data: result });
  }),
);

adminRouter.patch(
  '/reservations/:id/status',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        422,
        'Choose a valid reservation status.',
        'validation_error',
      );
    }

    const transition = await getStore().updateReservationStatus(
      req.params.id,
      parsed.data.status,
    );
    if (!transition) {
      throw new ApiError(404, 'Reservation not found.', 'not_found');
    }

    // Email only after the database has accepted the transition. The status is
    // already durable at this point, so an SMTP failure is reported alongside
    // the successful update rather than failing the request.
    const notification = transition.changed
      ? await notifyReservationStatusChange(
          transition.reservation,
          transition.previousStatus,
          parsed.data.status,
        )
      : 'skipped';

    res.json({
      success: true,
      data: {
        reservation: transition.reservation,
        changed: transition.changed,
        notification,
      },
    });
  }),
);

adminRouter.patch(
  '/reservations/:id/attendance',
  requireAdmin,
  crmWriteLimiter,
  asyncHandler(async (req, res) => {
    const parsed = reservationAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        422,
        'Choose a valid attendance status.',
        'validation_error',
      );
    }

    const reservation = await getStore().updateReservationAttendance(
      req.params.id,
      parsed.data.attendance,
    );
    if (!reservation) {
      throw new ApiError(404, 'Reservation not found.', 'not_found');
    }

    res.json({ success: true, data: { reservation } });
  }),
);
