import { z } from 'zod';
import {
  getBookingLimits,
  isSlotInPast,
  isValidISODate,
  TIME_SLOTS,
  type TimeSlot,
} from '../utils/time.js';

const phoneDigits = (value: string) => value.replace(/\D/g, '').length;

const phoneSchema = z
  .string()
  .trim()
  .min(8, 'Please enter a valid phone number.')
  .max(24, 'Please enter a valid phone number.')
  .regex(/^[+()\-\s0-9]+$/, 'Please use digits, spaces, +, - or parentheses.')
  .refine(
    (value) => phoneDigits(value) >= 8 && phoneDigits(value) <= 15,
    'Please enter a valid phone number.',
  );

const timeSlotSchema = z.enum([...TIME_SLOTS] as [TimeSlot, ...TimeSlot[]]);

const bookingDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid date.')
  .refine(isValidISODate, 'Please choose a valid date.')
  .refine((value) => {
    const limits = getBookingLimits();
    return value >= limits.today;
  }, 'Reservations cannot be made for a past date.')
  .refine((value) => {
    const limits = getBookingLimits();
    return value <= limits.maxDate;
  }, 'Reservations can be made up to 90 days in advance.');

export const createReservationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Please enter your full name.')
      .max(80, 'Please keep your name under 80 characters.'),
    phone: phoneSchema,
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please enter a valid email address.')
      .max(160, 'Please keep your email under 160 characters.'),
    date: bookingDateSchema,
    time: timeSlotSchema,
    guests: z.coerce
      .number()
      .int('Please select a valid party size.')
      .min(1, 'Please select at least one guest.')
      .max(12, 'For parties above 12, please call our private dining team.'),
    specialRequests: z
      .string()
      .trim()
      .max(500, 'Please keep requests under 500 characters.')
      .optional()
      .default(''),
    website: z.string().max(0, 'Unable to submit this request.').optional().default(''),
  })
  .superRefine((value, context) => {
    if (isValidISODate(value.date) && isSlotInPast(value.date, value.time)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['time'],
        message: 'That seating has passed. Please choose a later time.',
      });
    }
  });

export const availabilityQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please provide a valid date.')
    .refine(isValidISODate, 'Please provide a valid date.'),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(200),
});

export const adminReservationsQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'confirmed', 'rejected']).default('all'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const updateStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'rejected']),
});
