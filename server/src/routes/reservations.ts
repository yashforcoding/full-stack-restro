import { Router } from 'express';
import { config } from '../config/env.js';
import { getStore } from '../store/index.js';
import { reservationLimiter } from '../middleware/rateLimits.js';
import { asyncHandler, ApiError } from '../utils/errors.js';
import {
  getBookingLimits,
  isSlotInPast,
  TIME_SLOTS,
} from '../utils/time.js';
import {
  availabilityQuerySchema,
  createReservationSchema,
} from '../validation/schemas.js';

export const reservationsRouter = Router();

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
      },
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
