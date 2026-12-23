import { Schema, model, type InferSchemaType } from 'mongoose';

const reservationClaimSchema = new Schema(
  {
    reservationId: {
      type: Schema.Types.ObjectId,
      ref: 'Reservation',
      required: true,
      index: true,
    },
    reference: { type: String, required: true, trim: true, uppercase: true },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      required: true,
      index: true,
    },
    reviewedAt: { type: Date, default: null },
    reviewedByAdminId: {
      type: Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

reservationClaimSchema.index({ reservationId: 1, status: 1 });
reservationClaimSchema.index({ customerId: 1, createdAt: -1 });
reservationClaimSchema.index({ status: 1, createdAt: -1 });
reservationClaimSchema.index(
  { reservationId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
    name: 'one_pending_claim_per_reservation',
  },
);

export type ReservationClaimDocument = InferSchemaType<
  typeof reservationClaimSchema
> & {
  _id: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export const ReservationClaim = model('ReservationClaim', reservationClaimSchema);
