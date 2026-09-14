/**
 * Pure geo helpers: distance, walking time, unit formatting.
 * No platform dependencies so they are trivially unit-testable.
 */

export type LatLng = { latitude: number; longitude: number };

export type DistanceUnit = 'Miles' | 'Kilometers';

const EARTH_RADIUS_M = 6371008.8;
const METERS_PER_MILE = 1609.344;
const FEET_PER_METER = 3.28084;

/** Average walking speed used for ETAs (≈ 5 km/h, the same figure most map apps use). */
export const WALKING_SPEED_MPS = 1.4;
/** Typical urban driving speed for a rough in-app estimate (~30 km/h). */
export const DRIVING_SPEED_MPS = 8.3;
/** Casual cycling speed (~15 km/h). */
export const CYCLING_SPEED_MPS = 4.2;

/** Great-circle distance in metres between two coordinates (haversine). */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Straight-line distance under-estimates real walking distance because streets are not
 * straight. A ~1.3 detour factor is a common, conservative correction for city grids.
 */
export const STREET_DETOUR_FACTOR = 1.3;

export function estimatedRouteMeters(a: LatLng, b: LatLng): number {
  return haversineMeters(a, b) * STREET_DETOUR_FACTOR;
}

/**
 * Estimated on-street length of a multi-leg path (user → checkpoints → car). Each leg gets the
 * detour factor; an empty or single-point path is 0.
 */
export function estimatedPathMeters(points: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += estimatedRouteMeters(points[i - 1], points[i]);
  return total;
}

/** Seconds needed to cover `meters` at `speedMps`. */
export function travelSeconds(meters: number, speedMps: number): number {
  return meters / speedMps;
}

/** "1 min", "5 min", "1 hr 12 min". Rounds up so users are never late. */
export function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.ceil(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

/**
 * Formats a distance in the chosen unit.
 *  Miles:      "250 ft", "0.3 miles", "1.0 miles", "12 miles"
 *  Kilometers: "80 m", "0.3 km", "1.0 km", "12 km"
 */
export function formatDistance(meters: number, unit: DistanceUnit): string {
  if (unit === 'Miles') {
    const miles = meters / METERS_PER_MILE;
    if (miles < 0.1) {
      const feet = Math.round((meters * FEET_PER_METER) / 10) * 10;
      return `${Math.max(feet, 10)} ft`;
    }
    if (miles < 10) return `${miles.toFixed(1)} miles`;
    return `${Math.round(miles)} miles`;
  }
  const km = meters / 1000;
  if (km < 0.1) {
    const m = Math.round(meters / 10) * 10;
    return `${Math.max(m, 10)} m`;
  }
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Whole-number metres → pretty "(0.3 miles)" style parenthetical used on the Directions card. */
export function formatDistanceParen(meters: number, unit: DistanceUnit): string {
  return `(${formatDistance(meters, unit)})`;
}

/**
 * Compass bearing (degrees, 0 = north) from a to b. Used to point the "navigate" arrow.
 */
export function bearingDegrees(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Region (centre + deltas) that fits both points with some padding — used to frame
 * the map around the user and their car.
 */
export function regionForPoints(points: LatLng[], paddingFactor = 1.6) {
  const lats = points.map((p) => p.latitude);
  const lons = points.map((p) => p.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const latitudeDelta = Math.max((maxLat - minLat) * paddingFactor, 0.004);
  const longitudeDelta = Math.max((maxLon - minLon) * paddingFactor, 0.004);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLon + maxLon) / 2,
    latitudeDelta,
    longitudeDelta,
  };
}

/** Web-Mercator helpers (slippy-map tile maths) shared by the web map fallback. */
export function lonToTileX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * 2 ** zoom;
}

export function latToTileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** zoom;
}

/** Zoom level such that `region` fits inside a `widthPx` × `heightPx` viewport (256px tiles). */
export function zoomForRegion(
  region: { latitude: number; latitudeDelta: number; longitudeDelta: number },
  widthPx: number,
  heightPx: number,
  maxZoom = 18,
): number {
  const zx = Math.log2((widthPx / 256) * (360 / region.longitudeDelta));
  const latRad = (region.latitude * Math.PI) / 180;
  // Approximate latitude span in mercator units for the height fit.
  const zy = Math.log2((heightPx / 256) * (360 / (region.latitudeDelta / Math.cos(latRad))));
  const z = Math.min(zx, zy);
  return Math.max(2, Math.min(maxZoom, Math.floor(z)));
}
