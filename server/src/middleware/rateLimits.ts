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

export const reservationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: standardResponse(
    'Too many reservation attempts. Please wait a few minutes and try again.',
  ),
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: standardResponse('Too many requests. Please try again shortly.'),
});
