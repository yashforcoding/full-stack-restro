import { Router, type Request, type Response } from 'express';
import { config } from '../config/env.js';
import { attachCustomer } from '../middleware/auth.js';
import { lookupLimiter, reservationLimiter } from '../middleware/rateLimits.js';
import { getStore } from '../store/index.js';
import { asyncHandler, ApiError } from '../utils/errors.js';
import {
  getBookingLimits,
  isSlotInPast,
  TIME_SLOTS,
} from '../utils/time.js';
import { signTrackingToken, verifyTrackingToken } from '../utils/trackingToken.js';
import {
  availabilityQuerySchema,
  createReservationSchema,
  lookupReservationSchema,
} from '../validation/schemas.js';

export const reservationsRouter = Router();

function preventCaching(res: Response) {
  res.setHeader('Cache-Control', 'no-store');
}

function readBearerToken(req: Request): string | null {
  const header = req.header('authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

reservationsRouter.get(
  '/availability',
  asyncHandler(async (req, res) => {
    const parsed = availabilityQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ApiError(422, 'Please choose a valid date.', 'validation_error');
    }

    const { date } = parsed.data;
    const limits = getBookingLimits();
    if (date < limits.today || date > limits.maxDate) {
      throw new ApiError(
        422,
        'Please choose a date within the next 90 days.',
        'validation_error',
      );
    }

    const availability = await getStore().getAvailability(date);
    const slots = availability.map((slot) => {
      const passed = isSlotInPast(date, slot.time);
      return {
        time: slot.time,
        available: slot.available && !passed,
        remaining: passed ? 0 : slot.remaining,
        reason: passed ? 'past' : slot.available ? null : 'full',
      };
    });

    res.json({
      success: true,
      data: {
        date,
        slots,
        bookingWindowDays: config.bookingWindowDays,
      },
    });
  }),
);

reservationsRouter.post(
  '/',
  reservationLimiter,
  attachCustomer,
  asyncHandler(async (req, res) => {
    const parsed = createReservationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: 'Please check the highlighted fields.',
        code: 'validation_error',
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const store = getStore();
    const input = parsed.data;

    const availability = await store.getAvailability(input.date);
    const requestedSlot = availability.find((slot) => slot.time === input.time);
    if (!requestedSlot || !requestedSlot.available) {
      throw new ApiError(
        409,
        'That seating is fully booked. Please choose another time.',
        'slot_unavailable',
      );
    }

    const reservation = await store.createReservation({
      name: input.name,
      email: input.email,
      phone: input.phone,
      date: input.date,
      time: input.time,
      guests: input.guests,
      specialRequests: input.specialRequests,
      // Link only to the verified session, never to an unverified email/phone.
      customerId: req.customer?.id ?? null,
    });

    res.status(201).json({
      success: true,
      message:
        'Your reservation request has been received. Our concierge will confirm it shortly.',
      data: {
        reservation: {
          reference: reservation.reference,
          name: reservation.name,
          date: reservation.date,
          time: reservation.time,
          guests: reservation.guests,
          status: reservation.status,
        },
        // A capability for the success screen to poll this one reservation.
        // It contains no contact details and is never persisted client-side.
        trackingToken: signTrackingToken({
          id: reservation.id,
          reference: reservation.reference,
        }),
      },
    });
  }),
);

reservationsRouter.post(
  '/lookup',
  lookupLimiter,
  asyncHandler(async (req, res) => {
    preventCaching(res);

    const parsed = lookupReservationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: 'Enter your reservation reference and registered phone number.',
        code: 'validation_error',
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const match = await getStore().findReservationForTracking(
      parsed.data.reference,
      parsed.data.phone,
    );

    // One generic response for both a missing reference and a mismatched
    // phone number, so this endpoint cannot be used to confirm that a
    // reference exists.
    if (!match) {
      throw new ApiError(
        404,
        'We could not find a reservation matching those details. Please check and try again.',
        'reservation_not_found',
      );
    }

    res.json({
      success: true,
      data: {
        reservation: match.reservation,
        trackingToken: signTrackingToken({
          id: match.id,
          reference: match.reservation.reference,
        }),
      },
    });
  }),
);

reservationsRouter.get(
  '/status',
  asyncHandler(async (req, res) => {
    preventCaching(res);

    const token = readBearerToken(req);
    const payload = token ? verifyTrackingToken(token) : null;
    if (!payload) {
      throw new ApiError(
        401,
        'Your tracking session has expired. Please verify your reservation again.',
        'invalid_tracking_token',
      );
    }

    const reservation = await getStore().getReservationForTracking(
      payload.sub,
      payload.reference,
    );
    if (!reservation) {
      throw new ApiError(404, 'Reservation not found.', 'reservation_not_found');
    }

    res.json({
      success: true,
      data: { reservation },
    });
  }),
);

reservationsRouter.get(
  '/slots',
  asyncHandler(async (_req, res) => {
    res.json({
      success: true,
      data: {
        slots: TIME_SLOTS,
        capacity: config.slotCapacity,
        maxPartySize: config.maxPartySize,
      },
    });
  }),
);
