import { z } from 'zod';
import { CUSTOMER_TAGS, RESERVATION_ATTENDANCE_VALUES } from '../store/types.js';
import {
  getBookingLimits,
  getISTNow,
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

export const lookupReservationSchema = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^ES-[A-Z0-9]{6}$/, 'Enter a valid reservation reference.'),
  phone: phoneSchema,
});

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.').max(200),
});

const customerEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please enter a valid email address.')
  .max(160, 'Please keep your email under 160 characters.');

const customerPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be under 128 characters.')
  .regex(/[A-Za-z]/, 'Password must include at least one letter.')
  .regex(/[0-9]/, 'Password must include at least one number.');

const profilePhotoSchema = z
  .union([
    z.literal(''),
    z.null(),
    z
      .string()
      .trim()
      .max(650000, 'That image is too large. Please choose a smaller photo.')
      .refine(
        (value) =>
          /^https?:\/\/\S+$/i.test(value) ||
          /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/i.test(value),
        'Use a valid image URL or a PNG, JPG or WebP image.',
      ),
  ])
  .transform((value) => (value ? value : null));

const profileDateSchema = z
  .union([
    z.literal(''),
    z.null(),
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please choose a valid date.')
      .refine(isValidISODate, 'Please choose a valid date.'),
  ])
  .transform((value) => (value ? value : null))
  .refine(
    (value) => value === null || value >= '1900-01-01',
    'Please choose a realistic date.',
  )
  .refine(
    (value) => value === null || value <= getISTNow().date,
    'Please choose a date that is not in the future.',
  );

const profileText = (max: number, label: string) =>
  z.string().trim().max(max, `Please keep ${label} under ${max} characters.`);

const voluntaryProfileShape = {
  profilePhoto: profilePhotoSchema.optional(),
  dateOfBirth: profileDateSchema.optional(),
  anniversary: profileDateSchema.optional(),
  dietaryPreferences: profileText(300, 'dietary preferences').optional(),
  foodAllergies: profileText(300, 'allergies').optional(),
  favouriteCuisine: profileText(80, 'favourite cuisine').optional(),
  preferredSeating: profileText(120, 'seating preferences').optional(),
  personalizationConsent: z.boolean().optional(),
};

function hasVoluntaryProfileData(input: {
  profilePhoto?: string | null;
  dateOfBirth?: string | null;
  anniversary?: string | null;
  dietaryPreferences?: string;
  foodAllergies?: string;
  favouriteCuisine?: string;
  preferredSeating?: string;
}): boolean {
  return Boolean(
    input.profilePhoto ||
      input.dateOfBirth ||
      input.anniversary ||
      input.dietaryPreferences ||
      input.foodAllergies ||
      input.favouriteCuisine ||
      input.preferredSeating,
  );
}

export const customerRegisterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Please enter your full name.')
      .max(80, 'Please keep your name under 80 characters.'),
    email: customerEmailSchema,
    phone: phoneSchema,
    password: customerPasswordSchema,
    ...voluntaryProfileShape,
  })
  .superRefine((value, context) => {
    if (hasVoluntaryProfileData(value) && value.personalizationConsent !== true) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['personalizationConsent'],
        message: 'Please agree before we store your personal preferences.',
      });
    }
  });

export const customerProfileUpdateSchema = z
  .object({
    ...voluntaryProfileShape,
  })
  .strict()
  .superRefine((value, context) => {
    if (hasVoluntaryProfileData(value) && value.personalizationConsent !== true) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['personalizationConsent'],
        message: 'Please agree before we store your personal preferences.',
      });
    }
  });

const customerTagSchema = z.enum(CUSTOMER_TAGS);

export const adminCustomerListQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    name: z.string().trim().max(80).optional(),
    email: z.string().trim().max(160).optional(),
    phone: z.string().trim().max(24).optional(),
    tag: z.enum(['all', ...CUSTOMER_TAGS]).default('all'),
    type: z.enum(['all', 'new', 'returning']).default('all'),
    registeredFrom: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid start date.')
      .refine(isValidISODate, 'Choose a valid start date.')
      .optional(),
    registeredTo: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid end date.')
      .refine(isValidISODate, 'Choose a valid end date.')
      .optional(),
    sort: z.enum(['recent', 'latest_reservation', 'name']).default('recent'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .superRefine((value, context) => {
    if (
      value.registeredFrom &&
      value.registeredTo &&
      value.registeredFrom > value.registeredTo
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['registeredTo'],
        message: 'The end date must be on or after the start date.',
      });
    }
  });

export const adminCustomerUpdateSchema = z
  .object({
    ...voluntaryProfileShape,
    adminNotes: profileText(1000, 'internal notes').optional(),
    tags: z
      .array(customerTagSchema)
      .max(CUSTOMER_TAGS.length, 'Too many tags.')
      .refine((tags) => new Set(tags).size === tags.length, 'Tags must be unique.')
      .optional(),
  })
  .strict();

export const customerTagsUpdateSchema = z.object({
  tags: z
    .array(customerTagSchema)
    .max(CUSTOMER_TAGS.length, 'Too many tags.')
    .refine((tags) => new Set(tags).size === tags.length, 'Tags must be unique.'),
});

export const reservationAttendanceSchema = z.object({
  attendance: z.enum(RESERVATION_ATTENDANCE_VALUES),
});

export const claimReservationSchema = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^ES-[A-Z0-9]{6}$/, 'Enter a valid reservation reference.'),
  phone: phoneSchema,
});

export const reviewClaimSchema = z.object({
  decision: z.enum(['approve', 'reject']),
});

export const eraseCustomerSchema = z.object({
  mode: z.enum(['anonymize', 'delete']),
});

export const customerLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160, 'Please keep your email under 160 characters.'),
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
