import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { crmWriteLimiter } from '../middleware/rateLimits.js';
import { getStore } from '../store/index.js';
import { asyncHandler, ApiError, zodDetails } from '../utils/errors.js';
import {
  adminCustomerListQuerySchema,
  adminCustomerUpdateSchema,
  customerTagsUpdateSchema,
  eraseCustomerSchema,
  reviewClaimSchema,
} from '../validation/schemas.js';

export const crmRouter = Router();

crmRouter.use(requireAdmin);

function validationError(
  res: import('express').Response,
  message: string,
  errors: Record<string, string[]>,
) {
  res.status(422).json({
    success: false,
    message,
    code: 'validation_error',
    errors,
  });
}

crmRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const overview = await getStore().getCrmOverview();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: { overview } });
  }),
);

crmRouter.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const parsed = adminCustomerListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      validationError(
        res,
        'Those customer filters are not valid.',
        zodDetails(parsed.error),
      );
      return;
    }

    const result = await getStore().listCustomers(parsed.data);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: result });
  }),
);

crmRouter.get(
  '/customers/:id',
  asyncHandler(async (req, res) => {
    const profile = await getStore().getCustomerProfile(req.params.id);
    if (!profile) {
      throw new ApiError(404, 'Customer not found.', 'not_found');
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: { profile } });
  }),
);

crmRouter.patch(
  '/customers/:id',
  crmWriteLimiter,
  asyncHandler(async (req, res) => {
    const parsed = adminCustomerUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      validationError(
        res,
        'Please check the customer details.',
        zodDetails(parsed.error),
      );
      return;
    }

    const store = getStore();
    const updated = await store.updateCustomerCrm(req.params.id, parsed.data);
    if (!updated) {
      throw new ApiError(404, 'Customer not found.', 'not_found');
    }
    const profile = await store.getCustomerProfile(updated.id);
    res.json({ success: true, data: { profile } });
  }),
);

crmRouter.patch(
  '/customers/:id/tags',
  crmWriteLimiter,
  asyncHandler(async (req, res) => {
    const parsed = customerTagsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      validationError(res, 'Please choose valid tags.', zodDetails(parsed.error));
      return;
    }

    const store = getStore();
    const updated = await store.updateCustomerCrm(req.params.id, {
      tags: parsed.data.tags,
    });
    if (!updated) {
      throw new ApiError(404, 'Customer not found.', 'not_found');
    }
    const profile = await store.getCustomerProfile(updated.id);
    res.json({ success: true, data: { profile } });
  }),
);

crmRouter.post(
  '/customers/:id/erase',
  crmWriteLimiter,
  asyncHandler(async (req, res) => {
    const parsed = eraseCustomerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        422,
        'Choose whether to anonymize or delete the customer.',
        'validation_error',
        zodDetails(parsed.error),
      );
    }

    const result = await getStore().eraseCustomer(
      req.params.id,
      parsed.data.mode,
    );
    if (!result) {
      throw new ApiError(404, 'Customer not found.', 'not_found');
    }

    res.json({
      success: true,
      message:
        result.mode === 'delete'
          ? 'Customer account deleted. Reservation records were retained without an account link.'
          : 'Customer account anonymized. Reservation records were retained without an account link.',
      data: { result },
    });
  }),
);

crmRouter.get(
  '/claims',
  asyncHandler(async (_req, res) => {
    const claims = await getStore().listPendingClaims();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: { claims } });
  }),
);

crmRouter.patch(
  '/claims/:id',
  crmWriteLimiter,
  asyncHandler(async (req, res) => {
    const parsed = reviewClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(
        422,
        'Choose whether to approve or reject the claim.',
        'validation_error',
        zodDetails(parsed.error),
      );
    }

    const admin = req.admin;
    if (!admin) {
      throw new ApiError(401, 'Your session has expired.', 'unauthorized');
    }

    const result = await getStore().reviewReservationClaim(
      req.params.id,
      parsed.data.decision,
      admin.id,
    );

    if (!result.ok) {
      if (result.reason === 'not_found') {
        throw new ApiError(404, 'Claim request not found.', 'not_found');
      }
      if (result.reason === 'already_reviewed') {
        throw new ApiError(
          409,
          'This claim request has already been reviewed.',
          'claim_already_reviewed',
        );
      }
      throw new ApiError(
        409,
        'The reservation is no longer eligible to be linked to this account.',
        'reservation_unavailable',
      );
    }

    res.json({
      success: true,
      data: { claim: result.claim, reservation: result.reservation },
    });
  }),
);
