import { useCallback, useEffect, useState } from 'react';
import {
  api,
  ApiError,
  type ReservationStatusSnapshot,
} from '../lib/api';
import { isAbortError } from '../lib/utils';

export const TRACKING_POLL_INTERVAL_MS = 12_000;

export type TrackingProblem = 'offline' | 'rate_limited' | 'expired' | null;

interface UseReservationTrackingOptions {
  initial: ReservationStatusSnapshot;
  token: string;
  intervalMs?: number;
}

interface UseReservationTrackingResult {
  reservation: ReservationStatusSnapshot;
  problem: TrackingProblem;
  lastCheckedAt: number | null;
  isLive: boolean;
  retryNow: () => void;
}

/**
 * Polls the guest's reservation status while the tracking view is mounted.
 * The next poll is scheduled only after the previous request settles, so a
 * slow network never stacks requests. Returning a cleanup function aborts any
 * in-flight request and cancels the pending timer.
 */
export function useReservationTracking({
  initial,
  token,
  intervalMs = TRACKING_POLL_INTERVAL_MS,
}: UseReservationTrackingOptions): UseReservationTrackingResult {
  const [reservation, setReservation] = useState<ReservationStatusSnapshot>(initial);
  const [problem, setProblem] = useState<TrackingProblem>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [isLive, setIsLive] = useState(Boolean(token));
  const [refreshKey, setRefreshKey] = useState(0);

  // A new reservation or token starts a fresh tracking session.
  useEffect(() => {
    setReservation(initial);
    setProblem(null);
    setLastCheckedAt(null);
    setIsLive(Boolean(token));
    // Only identity changes should reset; polling updates replace the snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, initial.reference]);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    let timer: number | undefined;
    let controller: AbortController | null = null;

    const schedule = (delay: number) => {
      if (cancelled) return;
      timer = window.setTimeout(() => void poll(), delay);
    };

    const poll = async () => {
      if (cancelled) return;
      controller = new AbortController();

      try {
        const result = await api.reservationStatus(token, controller.signal);
        if (cancelled) return;
        setReservation(result.reservation);
        setProblem(null);
        setIsLive(true);
        setLastCheckedAt(Date.now());
        schedule(intervalMs);
      } catch (error) {
        if (cancelled || isAbortError(error)) return;

        if (error instanceof ApiError && [401, 403, 404].includes(error.status)) {
          setProblem('expired');
          setIsLive(false);
          return;
        }

        if (error instanceof ApiError && error.status === 429) {
          setProblem('rate_limited');
          // Back off beyond the normal cadence, then try again automatically.
          schedule(Math.max(intervalMs, 30_000));
          return;
        }

        setProblem('offline');
        schedule(intervalMs);
      }
    };

    schedule(intervalMs);

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      controller?.abort();
    };
  }, [token, intervalMs, refreshKey]);

  const retryNow = useCallback(() => {
    if (problem === 'expired') return;
    setProblem(null);
    setRefreshKey((value) => value + 1);
  }, [problem]);

  return { reservation, problem, lastCheckedAt, isLive, retryNow };
}
