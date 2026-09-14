import { useEffect, useMemo, useState } from 'react';
import type { Spot } from '@/data/mock';
import { useApp } from '@/store/AppStore';
import {
  CYCLING_SPEED_MPS,
  DRIVING_SPEED_MPS,
  WALKING_SPEED_MPS,
  estimatedPathMeters,
  formatDistance,
  formatDuration,
  travelSeconds,
  type LatLng,
} from './geo';
import { getCurrentFix, watchPosition, type Fix, type LocationError } from './location';

export type RouteEstimate = {
  /** Estimated on-street distance in metres (haversine × detour factor). */
  meters: number;
  distanceText: string; // "0.3 miles" / "480 m"
  walkText: string; // "5 min"
  driveText: string; // "2 min"
  bikeText: string; // "3 min"
  walkSeconds: number;
};

/** Waypoints between the user and the car, in walking order (most recent checkpoint first). */
export function routeWaypoints(spot: Pick<Spot, 'checkpoints'> | null | undefined): LatLng[] {
  return [...(spot?.checkpoints ?? [])].reverse().map((c) => ({ latitude: c.latitude, longitude: c.longitude }));
}

export function estimateRoute(from: LatLng, to: LatLng, unit: 'Miles' | 'Kilometers', via: LatLng[] = []): RouteEstimate {
  const meters = estimatedPathMeters([from, ...via, to]);
  const walkSeconds = travelSeconds(meters, WALKING_SPEED_MPS);
  return {
    meters,
    distanceText: formatDistance(meters, unit),
    walkText: formatDuration(walkSeconds),
    driveText: formatDuration(travelSeconds(meters, DRIVING_SPEED_MPS)),
    bikeText: formatDuration(travelSeconds(meters, CYCLING_SPEED_MPS)),
    walkSeconds,
  };
}

/**
 * Live distance / ETA from the device to `spot`.
 *
 * - Seeds from the store's last known fix so the UI is instant.
 * - Requests a fresh fix on mount and (optionally) keeps watching while the screen is open.
 * - Recomputes when the miles/km setting changes.
 */
export function useRouteEstimate(spot: Spot | null | undefined, opts: { watch?: boolean } = {}) {
  const { lastFix, setLastFix, settings } = useApp();
  const [fix, setFix] = useState<Fix | null>(lastFix);
  const [error, setError] = useState<LocationError | null>(null);
  const [loading, setLoading] = useState(!lastFix);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    (async () => {
      try {
        const f = await getCurrentFix({ timeoutMs: 12000 });
        if (cancelled) return;
        setFix(f);
        setLastFix(f);
        setError(null);
      } catch (e) {
        if (!cancelled) setError(e as LocationError);
      } finally {
        if (!cancelled) setLoading(false);
      }
      if (opts.watch && !cancelled) {
        unsubscribe = await watchPosition(
          (f) => {
            if (cancelled) return;
            setFix(f);
            setLastFix(f);
          },
          (e) => {
            if (!cancelled) setError(e);
          },
        );
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [opts.watch, setLastFix]);

  const waypoints = useMemo(() => routeWaypoints(spot), [spot]);

  const estimate = useMemo<RouteEstimate | null>(() => {
    if (!spot || !fix) return null;
    return estimateRoute(fix, spot, settings.distanceUnit, waypoints);
  }, [spot, fix, settings.distanceUnit, waypoints]);

  return { fix, estimate, error, loading, unit: settings.distanceUnit, waypoints };
}
