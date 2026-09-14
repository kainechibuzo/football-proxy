import { Platform } from 'react-native';
import * as Location from 'expo-location';
import type { LatLng } from './geo';

/**
 * A resolved postal address, split the way the UI displays it.
 *  line1: "123 Main Street"        (street number + street, or place name)
 *  line2: "San Francisco, CA 94105" (city, region postal)
 *  country: "United States"
 */
export type Address = {
  line1: string;
  line2: string;
  country: string;
  /** True when we could not resolve a real address and fell back to coordinates. */
  approximate: boolean;
};

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_MIN_INTERVAL_MS = 1100; // Nominatim usage policy: max 1 request / second
let lastNominatimCall = 0;

export function coordinateLabel({ latitude, longitude }: LatLng): string {
  const lat = `${Math.abs(latitude).toFixed(5)}° ${latitude >= 0 ? 'N' : 'S'}`;
  const lon = `${Math.abs(longitude).toFixed(5)}° ${longitude >= 0 ? 'E' : 'W'}`;
  return `${lat}, ${lon}`;
}

function fallbackAddress(coords: LatLng): Address {
  return {
    line1: 'Saved location',
    line2: coordinateLabel(coords),
    country: '',
    approximate: true,
  };
}

function joinParts(parts: (string | null | undefined)[], sep = ' '): string {
  return parts.filter((p): p is string => !!p && p.trim().length > 0).join(sep);
}

/** Map an expo-location geocoded address to our display shape. */
function fromExpo(a: Location.LocationGeocodedAddress, coords: LatLng): Address {
  const street = joinParts([a.streetNumber, a.street]);
  const line1 = street || a.name || a.district || 'Saved location';
  const cityRegion = joinParts([a.city || a.subregion || a.district, a.region], ', ');
  const line2 = joinParts([cityRegion, a.postalCode]) || coordinateLabel(coords);
  return {
    line1,
    line2,
    country: a.country ?? '',
    approximate: !street && !a.name,
  };
}

type NominatimResponse = {
  display_name?: string;
  address?: {
    house_number?: string;
    road?: string;
    pedestrian?: string;
    footway?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
};

/** Map a Nominatim response to our display shape. */
function fromNominatim(r: NominatimResponse, coords: LatLng): Address {
  const a = r.address ?? {};
  const road = a.road || a.pedestrian || a.footway;
  const street = joinParts([a.house_number, road]);
  const line1 = street || a.neighbourhood || a.suburb || 'Saved location';
  const city = a.city || a.town || a.village || a.county;
  const line2 = joinParts([joinParts([city, a.state], ', '), a.postcode]) || coordinateLabel(coords);
  return { line1, line2, country: a.country ?? '', approximate: !street };
}

async function reverseGeocodeNominatim(coords: LatLng, signal?: AbortSignal): Promise<Address | null> {
  const wait = NOMINATIM_MIN_INTERVAL_MS - (Date.now() - lastNominatimCall);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastNominatimCall = Date.now();

  // Language goes in the query string: a custom Accept-Language header would trigger a CORS
  // preflight that Nominatim rejects. Browsers add Referer automatically, which satisfies the
  // "identify your application" clause of the usage policy.
  const lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en';
  const url =
    `${NOMINATIM_URL}?format=jsonv2&zoom=18&addressdetails=1` +
    `&lat=${coords.latitude}&lon=${coords.longitude}&accept-language=${encodeURIComponent(lang)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const json = (await res.json()) as NominatimResponse;
  if (!json.address && !json.display_name) return null;
  return fromNominatim(json, coords);
}

/**
 * Reverse-geocode a coordinate into a display address.
 *
 * - iOS / Android: uses the platform geocoder through expo-location (no API key, offline-capable
 *   on iOS for cached areas).
 * - Web: expo-location has no geocoder, so we query OpenStreetMap Nominatim (rate-limited, attribution
 *   shown on the map).
 *
 * Never throws; falls back to a coordinate label so a spot can always be saved.
 */
export async function reverseGeocode(coords: LatLng, opts: { timeoutMs?: number } = {}): Promise<Address> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    if (Platform.OS === 'web') {
      const a = await reverseGeocodeNominatim(coords, controller.signal);
      return a ?? fallbackAddress(coords);
    }
    const results = await Promise.race([
      Location.reverseGeocodeAsync(coords),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('geocode timeout')), timeoutMs)),
    ]);
    if (results && results.length > 0) return fromExpo(results[0], coords);
    return fallbackAddress(coords);
  } catch {
    return fallbackAddress(coords);
  } finally {
    clearTimeout(timer);
  }
}

/* -------------------------------------------------------------------------- */
/* Forward geocoding (destination search for Find Parking)                    */
/* -------------------------------------------------------------------------- */

export type PlaceSuggestion = LatLng & {
  id: string;
  /** Short primary label ("Eko Hotel"). */
  title: string;
  /** Remaining address ("Adetokunbo Ademola St, Victoria Island, Lagos"). */
  subtitle: string;
};

type NominatimSearchRow = {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
};

/**
 * Search a free-text destination. Uses the platform geocoder on native when available and
 * Nominatim everywhere else (1 req/s policy respected; results biased to `near`). Never throws.
 * Call it only on an explicit user action (submit / search button): the Nominatim usage policy
 * forbids client-side auto-complete, so never wire this to a keystroke.
 */
export async function searchPlaces(query: string, near: LatLng | null, opts: { limit?: number; timeoutMs?: number } = {}): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const limit = opts.limit ?? 6;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 8000);
  try {
    if (Platform.OS !== 'web') {
      try {
        const rows = await Promise.race([
          Location.geocodeAsync(q),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('geocode timeout')), opts.timeoutMs ?? 8000)),
        ]);
        if (rows.length > 0) {
          return rows.slice(0, limit).map((r, i) => ({
            id: `native-${i}-${r.latitude.toFixed(5)}`,
            latitude: r.latitude,
            longitude: r.longitude,
            title: q,
            subtitle: coordinateLabel(r),
          }));
        }
      } catch {
        // fall through to Nominatim
      }
    }
    const wait = NOMINATIM_MIN_INTERVAL_MS - (Date.now() - lastNominatimCall);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastNominatimCall = Date.now();
    const lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en';
    let url = `${NOMINATIM_SEARCH_URL}?format=jsonv2&limit=${limit}&q=${encodeURIComponent(q)}&accept-language=${encodeURIComponent(lang)}`;
    if (near) {
      // ~25 km box around the user, non-bounded: local results first, still finds far-away cities.
      const d = 0.25;
      url += `&viewbox=${near.longitude - d},${near.latitude + d},${near.longitude + d},${near.latitude - d}`;
    }
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const rows = (await res.json()) as NominatimSearchRow[];
    return rows.map((r) => {
      const title = r.name || r.display_name.split(',')[0];
      const rest = r.display_name.startsWith(title) ? r.display_name.slice(title.length).replace(/^,\s*/, '') : r.display_name;
      return { id: `osm-${r.place_id}`, latitude: Number(r.lat), longitude: Number(r.lon), title, subtitle: rest };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
