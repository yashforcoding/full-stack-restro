import { Schema, model, type InferSchemaType } from 'mongoose';

const reservationSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true, index: true },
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
  },
  { timestamps: true, versionKey: false },
);

reservationSchema.index({ date: 1, time: 1, status: 1 });
reservationSchema.index({ createdAt: -1 });

export type ReservationDocument = InferSchemaType<typeof reservationSchema> & {
  _id: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export const Reservation = model('Reservation', reservationSchema);
