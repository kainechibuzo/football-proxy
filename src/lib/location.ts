import { Platform } from 'react-native';
import * as Location from 'expo-location';
import type { LatLng } from './geo';

export type Fix = LatLng & {
  /** Horizontal accuracy in metres (null when unknown). */
  accuracy: number | null;
  /** Epoch ms when the fix was taken. */
  timestamp: number;
};

export type LocationErrorCode = 'permission-denied' | 'services-disabled' | 'unavailable' | 'timeout';

export class LocationError extends Error {
  code: LocationErrorCode;
  /** Whether the user can still be prompted again (false → send them to Settings). */
  canAskAgain: boolean;
  constructor(code: LocationErrorCode, message: string, canAskAgain = true) {
    super(message);
    this.name = 'LocationError';
    this.code = code;
    this.canAskAgain = canAskAgain;
  }
}

export function describeLocationError(err: unknown): { title: string; message: string } {
  if (err instanceof LocationError) {
    switch (err.code) {
      case 'permission-denied':
        return {
          title: 'Location access needed',
          message: err.canAskAgain
            ? 'Findr needs your location to mark where you parked. Please allow location access and try again.'
            : 'Location access is turned off for Findr. Enable it in your device Settings to mark your spot.',
        };
      case 'services-disabled':
        return { title: 'Location is off', message: 'Turn on Location Services on your device, then try again.' };
      case 'timeout':
        return { title: 'Still searching for GPS', message: 'We could not get a precise fix in time. Move somewhere with a clearer view of the sky and try again.' };
      default:
        return { title: 'Location unavailable', message: 'We could not determine your position right now. Please try again.' };
    }
  }
  return { title: 'Location unavailable', message: 'We could not determine your position right now. Please try again.' };
}

function toFix(loc: Location.LocationObject): Fix {
  return {
    latitude: loc.coords.latitude,
    longitude: loc.coords.longitude,
    accuracy: loc.coords.accuracy ?? null,
    timestamp: loc.timestamp,
  };
}

/** Ask for foreground ("while using") permission. Throws LocationError when denied. */
export async function ensureLocationPermission(): Promise<void> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return;
  if (!current.canAskAgain && current.status === Location.PermissionStatus.DENIED) {
    throw new LocationError('permission-denied', 'Location permission permanently denied', false);
  }
  const requested = await Location.requestForegroundPermissionsAsync();
  if (!requested.granted) {
    throw new LocationError('permission-denied', 'Location permission denied', requested.canAskAgain);
  }
}

/**
 * Get the device's current position.
 *
 * Strategy: request a high-accuracy fix with a timeout; if that times out but a recent
 * last-known position exists, use it rather than failing (better to save a slightly stale
 * spot than nothing — the user is literally standing next to their car).
 */
export async function getCurrentFix(opts: { timeoutMs?: number; maxAgeMs?: number } = {}): Promise<Fix> {
  const timeoutMs = opts.timeoutMs ?? 15000;
  const maxAgeMs = opts.maxAgeMs ?? 60000;

  await ensureLocationPermission();

  if (Platform.OS !== 'web') {
    const enabled = await Location.hasServicesEnabledAsync();
    if (!enabled) throw new LocationError('services-disabled', 'Location services disabled');
  }

  const fresh = Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
    // Web: forward to navigator.geolocation with our own timeout below.
  });
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new LocationError('timeout', 'GPS fix timed out')), timeoutMs),
  );

  try {
    return toFix(await Promise.race([fresh, timeout]));
  } catch (err) {
    // Fall back to a recent cached position if we have one.
    try {
      const last = await Location.getLastKnownPositionAsync({ maxAge: maxAgeMs });
      if (last) return toFix(last);
    } catch {
      /* ignore */
    }
    if (err instanceof LocationError) throw err;
    const msg = err instanceof Error ? err.message : String(err);
    if (/denied|permission/i.test(msg)) throw new LocationError('permission-denied', msg);
    throw new LocationError('unavailable', msg);
  }
}

/**
 * Subscribe to position updates (used by the Map screen to move the "you are here" dot
 * and keep the distance readout live). Returns an unsubscribe function.
 */
export async function watchPosition(onFix: (fix: Fix) => void, onError?: (err: LocationError) => void): Promise<() => void> {
  try {
    await ensureLocationPermission();
    const sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 4000, distanceInterval: 5 },
      (loc) => onFix(toFix(loc)),
    );
    return () => sub.remove();
  } catch (err) {
    onError?.(err instanceof LocationError ? err : new LocationError('unavailable', String(err)));
    return () => {};
  }
}
