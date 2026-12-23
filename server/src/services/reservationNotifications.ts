import type { ReservationRecord, ReservationStatus } from '../store/types.js';
import {
  sendReservationStatusEmail,
  type EmailNotificationOutcome,
} from './reservationMailer.js';

/**
 * Decides whether a persisted transition deserves a customer email.
 *
 * Only pending → confirmed and pending → rejected notify the guest. The
 * previousStatus comes from the store's atomic write, so repeated or
 * concurrent requests for the same target status cannot send duplicates.
 */
export async function notifyReservationStatusChange(
  reservation: ReservationRecord,
  previousStatus: ReservationStatus,
  nextStatus: ReservationStatus,
): Promise<EmailNotificationOutcome> {
  if (previousStatus === nextStatus) return 'skipped';
  if (previousStatus !== 'pending') return 'skipped';
  if (nextStatus !== 'confirmed' && nextStatus !== 'rejected') return 'skipped';

  try {
    return await sendReservationStatusEmail(reservation, nextStatus);
  } catch {
    return 'failed';
  }
}
