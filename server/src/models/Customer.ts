import { Schema, model, type InferSchemaType } from 'mongoose';
import { CUSTOMER_TAGS } from '../store/types.js';

const isoDateValidator = {
  validator(value: string | null | undefined) {
    if (value === null || value === undefined) return true;
    return /^\d{4}-\d{2}-\d{2}$/.test(value);
  },
  message: 'Dates must use YYYY-MM-DD format.',
};

const customerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
      maxlength: 160,
    },
    phone: { type: String, required: true, trim: true, maxlength: 24 },
    passwordHash: { type: String, required: true, select: false },

    // Voluntary personalisation fields. Every field is optional at registration.
    profilePhoto: { type: String, default: null, maxlength: 700000 },
    dateOfBirth: { type: String, default: null, validate: isoDateValidator },
    anniversary: { type: String, default: null, validate: isoDateValidator },
    dietaryPreferences: { type: String, default: '', trim: true, maxlength: 300 },
    foodAllergies: { type: String, default: '', trim: true, maxlength: 300 },
    favouriteCuisine: { type: String, default: '', trim: true, maxlength: 80 },
    preferredSeating: { type: String, default: '', trim: true, maxlength: 120 },
    personalizationConsent: { type: Boolean, default: false },
    personalizationConsentAt: { type: Date, default: null },

    // Internal CRM fields. Never returned by customer-facing endpoints.
    adminNotes: { type: String, default: '', trim: true, maxlength: 1000 },
    tags: {
      type: [{ type: String, enum: [...CUSTOMER_TAGS] }],
      default: [],
    },

    anonymizedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

customerSchema.index({ createdAt: -1 });
customerSchema.index({ tags: 1 });
customerSchema.index({ anonymizedAt: 1 });

export type CustomerDocument = InferSchemaType<typeof customerSchema> & {
  _id: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export const Customer = model('Customer', customerSchema);
