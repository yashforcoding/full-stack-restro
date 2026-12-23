import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config/env.js';
import {
  buildReservationStatusEmail,
  type EmailableReservationStatus,
} from '../emails/reservationStatusEmail.js';
import type { ReservationRecord } from '../store/types.js';

export type EmailNotificationOutcome = 'sent' | 'failed' | 'skipped';

let transporter: Transporter | null = null;
let warnedDisabled = false;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      ...(config.smtpUser
        ? { auth: { user: config.smtpUser, pass: config.smtpPass } }
        : {}),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transporter;
}

/**
 * Sends a branded status email. Delivery is best-effort: callers persist the
 * reservation status before calling this, and a provider failure never rolls
 * that status back or throws into the request handler.
 */
export async function sendReservationStatusEmail(
  reservation: ReservationRecord,
  status: EmailableReservationStatus,
): Promise<EmailNotificationOutcome> {
  if (!config.emailEnabled) {
    if (!warnedDisabled) {
      warnedDisabled = true;
      console.warn(
        '[email] SMTP is not configured (SMTP_HOST / MAIL_FROM). Status emails are skipped.',
      );
    }
    return 'skipped';
  }

  try {
    const message = buildReservationStatusEmail(reservation, status);
    await getTransporter().sendMail({
      from: config.mailFrom,
      to: reservation.email,
      replyTo: config.mailReplyTo || undefined,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    console.log(
      `[email] Sent ${status} notification for ${reservation.reference}.`,
    );
    return 'sent';
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown SMTP error';
    console.error(
      `[email] Could not send ${status} notification for ${reservation.reference}: ${reason}`,
    );
    return 'failed';
  }
}
