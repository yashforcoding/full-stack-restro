import { Router, type Response } from 'express';
import { config } from '../config/env.js';
import { attachCustomer, requireCustomer } from '../middleware/auth.js';
import {
  customerClaimLimiter,
  customerLoginLimiter,
  customerRegistrationLimiter,
} from '../middleware/rateLimits.js';
import { getStore } from '../store/index.js';
import {
  DuplicateCustomerEmailError,
  type CustomerRecord,
  type CustomerWithPassword,
  type UpdateCustomerProfileInput,
} from '../store/types.js';
import {
  customerAuthCookieOptions,
  clearCustomerAuthCookieOptions,
  hashPassword,
  signCustomerToken,
  verifyPassword,
} from '../utils/auth.js';
import { asyncHandler, ApiError, zodDetails } from '../utils/errors.js';
import {
  claimReservationSchema,
  customerLoginSchema,
  customerProfileUpdateSchema,
  customerRegisterSchema,
} from '../validation/schemas.js';

export const customerRouter = Router();

function preventCaching(res: Response) {
  res.setHeader('Cache-Control', 'no-store');
}

/**
 * Only the customer's own voluntarily-provided profile fields are returned.
 * Internal CRM fields (tags, admin notes) never leave the admin API.
 */
function toPublicCustomer(customer: CustomerRecord | CustomerWithPassword) {
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    profilePhoto: customer.profilePhoto,
    dateOfBirth: customer.dateOfBirth,
    anniversary: customer.anniversary,
    dietaryPreferences: customer.dietaryPreferences,
    foodAllergies: customer.foodAllergies,
    favouriteCuisine: customer.favouriteCuisine,
    preferredSeating: customer.preferredSeating,
    personalizationConsent: customer.personalizationConsent,
    personalizationConsentAt: customer.personalizationConsentAt,
    lastLoginAt: customer.lastLoginAt,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
  };
}

customerRouter.post(
  '/register',
  customerRegistrationLimiter,
  asyncHandler(async (req, res) => {
    const parsed = customerRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: 'Please check the highlighted fields.',
        code: 'validation_error',
        errors: zodDetails(parsed.error),
      });
      return;
    }

    const store = getStore();
    const existing = await store.findCustomerByEmail(parsed.data.email);
    if (existing) {
      throw new ApiError(
        409,
        'An account with this email already exists. Please sign in instead.',
        'email_taken',
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    let customer: CustomerRecord;
    try {
      customer = await store.createCustomer({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        passwordHash,
      });
    } catch (error) {
      if (error instanceof DuplicateCustomerEmailError) {
        throw new ApiError(
          409,
          'An account with this email already exists. Please sign in instead.',
          'email_taken',
        );
      }
      throw error;
    }

    const profilePatch: UpdateCustomerProfileInput = {};
    if (parsed.data.profilePhoto !== undefined) {
      profilePatch.profilePhoto = parsed.data.profilePhoto;
    }
    if (parsed.data.dateOfBirth !== undefined) {
      profilePatch.dateOfBirth = parsed.data.dateOfBirth;
    }
    if (parsed.data.anniversary !== undefined) {
      profilePatch.anniversary = parsed.data.anniversary;
    }
    if (parsed.data.dietaryPreferences !== undefined) {
      profilePatch.dietaryPreferences = parsed.data.dietaryPreferences;
    }
    if (parsed.data.foodAllergies !== undefined) {
      profilePatch.foodAllergies = parsed.data.foodAllergies;
    }
    if (parsed.data.favouriteCuisine !== undefined) {
      profilePatch.favouriteCuisine = parsed.data.favouriteCuisine;
    }
    if (parsed.data.preferredSeating !== undefined) {
      profilePatch.preferredSeating = parsed.data.preferredSeating;
    }
    if (parsed.data.personalizationConsent !== undefined) {
      profilePatch.personalizationConsent = parsed.data.personalizationConsent;
    }
    if (Object.keys(profilePatch).length > 0) {
      customer =
        (await store.updateCustomerProfile(customer.id, profilePatch)) ??
        customer;
    }

    const token = signCustomerToken(customer);
    res.cookie(
      config.customerCookieName,
      token,
      customerAuthCookieOptions(req),
    );
    await store.updateCustomerLastLogin(customer.id);
    preventCaching(res);

    res.status(201).json({
      success: true,
      message: 'Your account is ready.',
      data: { customer: toPublicCustomer(customer) },
    });
  }),
);

customerRouter.post(
  '/login',
  customerLoginLimiter,
  asyncHandler(async (req, res) => {
    const parsed = customerLoginSchema.safeParse(req.body);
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
    const customer = await store.findCustomerByEmail(parsed.data.email);
    const passwordMatches = customer
      ? await verifyPassword(parsed.data.password, customer.passwordHash)
      : false;

    if (!customer || !passwordMatches) {
      throw new ApiError(
        401,
        'Invalid email or password.',
        'invalid_credentials',
      );
    }

    const token = signCustomerToken(customer);
    res.cookie(
      config.customerCookieName,
      token,
      customerAuthCookieOptions(req),
    );
    await store.updateCustomerLastLogin(customer.id);
    preventCaching(res);

    res.json({
      success: true,
      data: { customer: toPublicCustomer(customer) },
    });
  }),
);

customerRouter.post('/logout', (req, res) => {
  res.clearCookie(
    config.customerCookieName,
    clearCustomerAuthCookieOptions(req),
  );
  preventCaching(res);
  res.json({ success: true, message: 'Signed out.' });
});

customerRouter.get('/session', attachCustomer, (req, res) => {
  preventCaching(res);
  res.json({
    success: true,
    data: {
      customer: req.customer ? toPublicCustomer(req.customer) : null,
    },
  });
});

customerRouter.get('/me', requireCustomer, (req, res) => {
  preventCaching(res);
  res.json({
    success: true,
    data: { customer: toPublicCustomer(req.customer as CustomerRecord) },
  });
});

customerRouter.patch(
  '/me',
  requireCustomer,
  asyncHandler(async (req, res) => {
    const parsed = customerProfileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: 'Please check the highlighted profile fields.',
        code: 'validation_error',
        errors: zodDetails(parsed.error),
      });
      return;
    }

    const customer = req.customer;
    if (!customer) {
      throw new ApiError(
        401,
        'Please sign in to access your account.',
        'unauthorized',
      );
    }

    const updated = await getStore().updateCustomerProfile(
      customer.id,
      parsed.data,
    );
    if (!updated) {
      throw new ApiError(
        401,
        'Your session has expired. Please sign in again.',
        'unauthorized',
      );
    }

    preventCaching(res);
    res.json({
      success: true,
      message: 'Your profile has been updated.',
      data: { customer: toPublicCustomer(updated) },
    });
  }),
);

customerRouter.get(
  '/reservations',
  requireCustomer,
  asyncHandler(async (req, res) => {
    preventCaching(res);
    const customer = req.customer;
    if (!customer) {
      throw new ApiError(
        401,
        'Please sign in to access your account.',
        'unauthorized',
      );
    }
    const reservations = await getStore().listCustomerReservations(
      customer.id,
    );
    res.json({ success: true, data: { reservations } });
  }),
);

customerRouter.get(
  '/claims',
  requireCustomer,
  asyncHandler(async (req, res) => {
    preventCaching(res);
    const customer = req.customer;
    if (!customer) {
      throw new ApiError(
        401,
        'Please sign in to access your account.',
        'unauthorized',
      );
    }
    const claims = await getStore().listCustomerClaims(customer.id);
    res.json({ success: true, data: { claims } });
  }),
);

customerRouter.post(
  '/claims',
  customerClaimLimiter,
  requireCustomer,
  asyncHandler(async (req, res) => {
    preventCaching(res);
    const parsed = claimReservationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({
        success: false,
        message: 'Enter your reservation reference and registered phone number.',
        code: 'validation_error',
        errors: zodDetails(parsed.error),
      });
      return;
    }

    const customer = req.customer;
    if (!customer) {
      throw new ApiError(
        401,
        'Please sign in to access your account.',
        'unauthorized',
      );
    }

    const result = await getStore().requestReservationClaim({
      reference: parsed.data.reference,
      phone: parsed.data.phone,
      customer,
    });

    if (!result.ok) {
      if (result.reason === 'reservation_not_found') {
        throw new ApiError(
          404,
          'We could not find a reservation matching those details. Please check and try again.',
          'reservation_not_found',
        );
      }
      if (result.reason === 'already_linked') {
        throw new ApiError(
          409,
          'This reservation is already linked to an account.',
          'already_linked',
        );
      }
      if (result.reason === 'duplicate_claim') {
        throw new ApiError(
          409,
          'You already have a pending claim for this reservation.',
          'duplicate_claim',
        );
      }
      throw new ApiError(
        409,
        'This reservation is not eligible to be claimed.',
        'not_eligible',
      );
    }

    res.status(201).json({
      success: true,
      message:
        'Your reservation claim has been sent for review. We will link it to your account once approved.',
      data: { claim: result.claim },
    });
  }),
);
