import { Schema, model, type InferSchemaType } from 'mongoose';
import { RESERVATION_ATTENDANCE_VALUES } from '../store/types.js';

const reservationSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true, index: true },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 160 },
    phone: { type: String, required: true, trim: true, maxlength: 24 },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    time: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    guests: { type: Number, required: true, min: 1, max: 12 },
    specialRequests: { type: String, default: '', trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'rejected'],
      default: 'pending',
      required: true,
      index: true,
    },
    // Set explicitly by staff after the visit. A confirmed reservation is never
    // assumed to be a completed visit.
    attendance: {
      type: String,
      enum: [...RESERVATION_ATTENDANCE_VALUES],
      default: 'unrecorded',
      required: true,
    },
  },
  { timestamps: true, versionKey: false },
);

reservationSchema.index({ date: 1, time: 1, status: 1 });
reservationSchema.index({ createdAt: -1 });
reservationSchema.index({ customerId: 1, date: -1, time: -1 });
reservationSchema.index({ status: 1, attendance: 1 });

export type ReservationDocument = InferSchemaType<typeof reservationSchema> & {
  _id: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export const Reservation = model('Reservation', reservationSchema);
