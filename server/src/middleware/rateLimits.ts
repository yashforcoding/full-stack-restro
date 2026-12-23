import rateLimit from 'express-rate-limit';

const standardResponse = (message: string) => ({
  success: false,
  message,
  code: 'rate_limited',
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: standardResponse(
    'Too many sign-in attempts. Please wait a few minutes and try again.',
  ),
});

export const customerLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: standardResponse(
    'Too many sign-in attempts. Please wait a few minutes and try again.',
  ),
});

export const customerRegistrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: standardResponse(
    'Too many account creation attempts. Please wait a few minutes and try again.',
  ),
});

export const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Only failed verification attempts count towards the limit. A guest who
  // enters the right reference and phone can look up their table again.
  skipSuccessfulRequests: true,
  message: standardResponse(
    'Too many reservation lookup attempts. Please wait a few minutes and try again.',
  ),
});

export const reservationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: standardResponse(
    'Too many reservation attempts. Please wait a few minutes and try again.',
  ),
});

export const customerClaimLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: standardResponse(
    'Too many reservation claim attempts. Please wait a few minutes and try again.',
  ),
});

export const crmWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: standardResponse(
    'Too many CRM updates. Please wait a moment and try again.',
  ),
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: standardResponse('Too many requests. Please try again shortly.'),
});
