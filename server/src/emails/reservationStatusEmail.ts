import { config } from '../config/env.js';
import type { ReservationRecord } from '../store/types.js';

export type EmailableReservationStatus = 'confirmed' | 'rejected';

interface EmailContent {
  subject: string;
  preheader: string;
  eyebrow: string;
  heading: string;
  body: string;
  statusLabel: string;
  statusColor: string;
  statusBackground: string;
  statusBorder: string;
  closing: string;
}

const BRAND = {
  name: 'EMBER & SPICE',
  tagline: 'Wood-Fired Kitchen & Bar',
  addressLine1: '14 Pali Hill Road, Bandra West',
  addressLine2: 'Mumbai, Maharashtra 400050',
  phoneDisplay: '+91 22 4000 2014',
  phoneHref: 'tel:+912240002014',
  email: 'reserve@emberandspice.in',
} as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function formatTime(time: string): string {
  const [hoursRaw, minutes = '00'] = time.split(':');
  const hours = Number(hoursRaw);
  if (!Number.isFinite(hours)) return time;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minutes} ${suffix}`;
}

function getContent(
  status: EmailableReservationStatus,
  firstName: string,
  reference: string,
): EmailContent {
  if (status === 'confirmed') {
    return {
      subject: `Your table is confirmed · ${reference}`,
      preheader: `Your reservation at Ember & Spice is confirmed for ${reference}.`,
      eyebrow: 'Reservation confirmed',
      heading: 'Your table is confirmed.',
      body: `Dear ${firstName}, your reservation is confirmed. We are delighted to welcome you to the dining room and look forward to an evening by the fire.`,
      statusLabel: 'Confirmed',
      statusColor: '#DCE6CB',
      statusBackground: '#25301F',
      statusBorder: '#7F8B6A',
      closing:
        'If your plans change, please let us know at least 24 hours ahead so we can offer your table to another guest.',
    };
  }

  return {
    subject: `An update on your reservation · ${reference}`,
    preheader: `We have an update regarding reservation ${reference}.`,
    eyebrow: 'Reservation update',
    heading: 'We are unable to confirm this table.',
    body: `Dear ${firstName}, thank you for your patience while we reviewed your request. We are sorry that we cannot confirm reservation ${reference} for the date and time below.`,
    statusLabel: 'Unable to confirm',
    statusColor: '#F0C2B5',
    statusBackground: '#311B16',
    statusBorder: '#B56A55',
    closing:
      'Our reservations team would be glad to help you find another evening or seating. Please call us and we will do our best to welcome you.',
  };
}

export function buildReservationStatusEmail(
  reservation: ReservationRecord,
  status: EmailableReservationStatus,
): { subject: string; html: string; text: string } {
  const firstName = reservation.name.trim().split(/\s+/)[0] || 'Guest';
  const content = getContent(status, firstName, reservation.reference);
  const guestName = escapeHtml(firstName);
  const reference = escapeHtml(reservation.reference);
  const dateLabel = escapeHtml(formatDate(reservation.date));
  const timeLabel = escapeHtml(formatTime(reservation.time));
  const guestsLabel = `${reservation.guests} ${reservation.guests === 1 ? 'guest' : 'guests'}`;
  const closing = escapeHtml(content.closing);
  const websiteUrl = escapeHtml(config.clientOrigin.replace(/\/+$/, ''));

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark" />
    <meta name="supported-color-schemes" content="dark" />
    <title>${escapeHtml(content.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#080706;color:#F2E9DA;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      ${escapeHtml(content.preheader)}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#080706;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#100D0A;border:1px solid #2A231C;">
            <tr>
              <td style="padding:34px 34px 22px 34px;border-bottom:1px solid #2A231C;">
                <p style="margin:0;font-size:11px;letter-spacing:5px;text-transform:uppercase;color:#C8A46A;font-weight:bold;">
                  ${BRAND.name}
                </p>
                <p style="margin:9px 0 0 0;font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#9C8F7D;">
                  ${BRAND.tagline}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:34px 34px 8px 34px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="padding:7px 12px;border:1px solid ${content.statusBorder};background-color:${content.statusBackground};color:${content.statusColor};font-size:10px;letter-spacing:2px;text-transform:uppercase;font-weight:bold;">
                      ${escapeHtml(content.statusLabel)}
                    </td>
                  </tr>
                </table>
                <p style="margin:28px 0 0 0;font-size:11px;letter-spacing:4px;text-transform:uppercase;color:#C8A46A;font-weight:bold;">
                  ${escapeHtml(content.eyebrow)}
                </p>
                <h1 style="margin:14px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:38px;line-height:1.08;font-weight:normal;color:#F2E9DA;">
                  ${escapeHtml(content.heading)}
                </h1>
                <p style="margin:20px 0 0 0;font-size:15px;line-height:1.8;color:#D9CCB8;">
                  ${escapeHtml(content.body)}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 34px 8px 34px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #2A231C;border-bottom:1px solid #2A231C;">
                  <tr>
                    <td style="padding:18px 0 16px 0;border-bottom:1px solid #201A15;">
                      <p style="margin:0;font-size:9px;letter-spacing:3px;text-transform:uppercase;color:#9C8F7D;">Reference</p>
                      <p style="margin:6px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#C8A46A;">${reference}</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:16px 0 0 0;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td width="50%" valign="top" style="padding:0 12px 16px 0;">
                            <p style="margin:0;font-size:9px;letter-spacing:3px;text-transform:uppercase;color:#9C8F7D;">Date</p>
                            <p style="margin:7px 0 0 0;font-size:14px;line-height:1.5;color:#F2E9DA;">${dateLabel}</p>
                          </td>
                          <td width="50%" valign="top" style="padding:0 0 16px 0;">
                            <p style="margin:0;font-size:9px;letter-spacing:3px;text-transform:uppercase;color:#9C8F7D;">Time</p>
                            <p style="margin:7px 0 0 0;font-size:14px;line-height:1.5;color:#F2E9DA;">${timeLabel}</p>
                          </td>
                        </tr>
                        <tr>
                          <td colspan="2" valign="top">
                            <p style="margin:0;font-size:9px;letter-spacing:3px;text-transform:uppercase;color:#9C8F7D;">Party</p>
                            <p style="margin:7px 0 0 0;font-size:14px;line-height:1.5;color:#F2E9DA;">${escapeHtml(guestsLabel)}</p>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 34px 0 34px;">
                <p style="margin:0;font-size:13px;line-height:1.75;color:#B8AA97;">${closing}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 34px 34px 34px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #2A231C;">
                  <tr>
                    <td style="padding:22px 0 0 0;">
                      <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#C8A46A;">Need to reach us?</p>
                      <p style="margin:11px 0 0 0;font-size:13px;line-height:1.8;color:#D9CCB8;">
                        <a href="${BRAND.phoneHref}" style="color:#F2E9DA;text-decoration:none;">${BRAND.phoneDisplay}</a><br />
                        <a href="mailto:${BRAND.email}" style="color:#F2E9DA;text-decoration:none;">${BRAND.email}</a><br />
                        ${BRAND.addressLine1}<br />
                        ${BRAND.addressLine2}
                      </p>
                      <p style="margin:20px 0 0 0;font-size:11px;line-height:1.6;color:#9C8F7D;">
                        ${BRAND.name} · <a href="${websiteUrl}" style="color:#C8A46A;text-decoration:underline;">Visit our website</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0 0;font-size:10px;line-height:1.6;color:#746A5E;text-align:center;">
            This message was sent because a reservation was updated at ${BRAND.name}.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `${BRAND.name} — ${BRAND.tagline}`,
    '',
    content.heading,
    '',
    content.body,
    '',
    `Status: ${content.statusLabel}`,
    `Reference: ${reservation.reference}`,
    `Date: ${formatDate(reservation.date)}`,
    `Time: ${formatTime(reservation.time)}`,
    `Party: ${guestsLabel}`,
    '',
    content.closing,
    '',
    `Call: ${BRAND.phoneDisplay}`,
    `Email: ${BRAND.email}`,
    `${BRAND.addressLine1}, ${BRAND.addressLine2}`,
    `${config.clientOrigin.replace(/\/+$/, '')}`,
  ].join('\n');

  return { subject: content.subject, html, text };
}
