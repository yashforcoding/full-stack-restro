import jwt, { type JwtPayload } from 'jsonwebtoken';
import { config } from '../config/env.js';

export interface TrackingTokenPayload {
  sub: string;
  reference: string;
  purpose: 'reservation-status';
}

interface TrackingClaims extends JwtPayload {
  reference?: unknown;
  purpose?: unknown;
}

/**
 * Short-lived capability token that lets a guest who has already proved their
 * identity (by creating the reservation or by reference + phone lookup) poll
 * its status. It is deliberately scoped to a separate audience so an admin
 * session token can never be used here, and vice versa.
 */
export function signTrackingToken(reservation: {
  id: string;
  reference: string;
}): string {
  const payload: TrackingTokenPayload = {
    sub: reservation.id,
    reference: reservation.reference,
    purpose: 'reservation-status',
  };

  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.trackingTokenTtlSeconds,
    issuer: config.jwtIssuer,
    audience: config.jwtTrackingAudience,
  });
}

export function verifyTrackingToken(token: string): TrackingTokenPayload | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, {
      issuer: config.jwtIssuer,
      audience: config.jwtTrackingAudience,
    });

    if (typeof payload === 'string') return null;
    const claims = payload as TrackingClaims;
    if (
      !claims.sub ||
      typeof claims.reference !== 'string' ||
      claims.purpose !== 'reservation-status'
    ) {
      return null;
    }

    return {
      sub: String(claims.sub),
      reference: claims.reference,
      purpose: 'reservation-status',
    };
  } catch {
    return null;
  }
}
