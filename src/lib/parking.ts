import { haversineMeters, type LatLng } from './geo';

/**
 * Nearby parking from OpenStreetMap via the Overpass API.
 *
 * Zero-cost, key-less: the public Overpass instances are free for light, cached, well-behaved use.
 * Usage policy of the main instance (overpass-api.de), condensed:
 *   - stay well under ~10k requests / 1 GB per day *for the whole app* (all users combined);
 *     an app in regular use should aim for ~1/100 of that,
 *   - identify the app (User-Agent / Referer), cache and rate-limit,
 *   - on HTTP 429 / 504 back off ~30 s before retrying,
 *   - commercial / high-volume use should self-host or use a paid Overpass provider.
 * Everything below is designed around that: one bounded query per search, an in-memory cache
 * keyed by a ~200 m grid cell + radius, a minimum interval between calls, and mirror fallback.
 */

export type ParkingKind = 'lot' | 'garage' | 'street' | 'underground' | 'rooftop' | 'other';
export type ParkingFee = 'free' | 'paid' | 'unknown';
export type ParkingAccess = 'public' | 'customers' | 'private' | 'unknown';

export type ParkingPlace = {
  /** Stable OSM id, e.g. "way/123456". */
  id: string;
  name: string | null;
  kind: ParkingKind;
  fee: ParkingFee;
  access: ParkingAccess;
  latitude: number;
  longitude: number;
  /** Straight-line distance from the search centre, metres. */
  distanceMeters: number;
  capacity: number | null;
  operator: string | null;
  openingHours: string | null;
  /** Extra tagged facts we can show in the detail sheet (max height, surface, …). */
  notes: string[];
  raw: Record<string, string>;
};

export type ParkingSearchResult = {
  center: LatLng;
  radiusMeters: number;
  places: ParkingPlace[];
  fetchedAt: number;
  /** True when served from the in-memory cache. */
  cached: boolean;
  /** Which Overpass endpoint answered. */
  endpoint: string;
};

export type ParkingErrorCode = 'rate-limited' | 'timeout' | 'network' | 'server' | 'unknown';

export class ParkingError extends Error {
  code: ParkingErrorCode;
  constructor(code: ParkingErrorCode, message: string) {
    super(message);
    this.name = 'ParkingError';
    this.code = code;
  }
}

export function describeParkingError(err: unknown): { title: string; message: string } {
  if (err instanceof ParkingError) {
    switch (err.code) {
      case 'rate-limited':
        return { title: 'Parking search is busy', message: 'The free OpenStreetMap parking service is rate-limiting requests. Please wait ~30 seconds and try again.' };
      case 'timeout':
        return { title: 'Parking search timed out', message: 'OpenStreetMap took too long to answer. Try a smaller radius or try again in a moment.' };
      case 'network':
        return { title: 'You’re offline', message: 'Nearby parking needs an internet connection.' };
      case 'server':
        return { title: 'Parking service unavailable', message: 'The OpenStreetMap parking service returned an error. Please try again shortly.' };
      default:
        break;
    }
  }
  return { title: 'Could not load parking', message: err instanceof Error ? err.message : 'Please try again.' };
}

/* -------------------------------------------------------------------------- */
/* Endpoints, cache and throttling                                             */
/* -------------------------------------------------------------------------- */

/**
 * Public instances with global coverage. The FOSSGIS instance is the canonical one but is often
 * overloaded; the others state "no rate limit" in their published policies. We rotate on failure.
 */
export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
] as const;

export const DEFAULT_RADIUS_METERS = 800;
export const RADIUS_OPTIONS_METERS = [400, 800, 1500] as const;
const MAX_RESULTS = 60;
const QUERY_TIMEOUT_S = 12;
const FETCH_TIMEOUT_MS = 15_000;
const CACHE_TTL_MS = 10 * 60_000;
const MIN_INTERVAL_MS = 1_500;
const BACKOFF_AFTER_429_MS = 30_000;

type CacheEntry = { result: ParkingSearchResult };
const cache = new Map<string, CacheEntry>();
let lastCallAt = 0;
/** Per-endpoint "do not call before" timestamps (set for 30 s after a 429). */
const blockedUntil: number[] = OVERPASS_ENDPOINTS.map(() => 0);
let preferredEndpoint = 0;

/** ~200 m grid so users standing on the same block share one query. */
export function cacheKey(center: LatLng, radiusMeters: number): string {
  const cell = 0.002; // degrees ≈ 220 m lat
  const la = Math.round(center.latitude / cell) * cell;
  const lo = Math.round(center.longitude / cell) * cell;
  return `${la.toFixed(3)},${lo.toFixed(3)}:${radiusMeters}`;
}

/** Test hook. */
export function _resetParkingCache() {
  cache.clear();
  lastCallAt = 0;
  blockedUntil.fill(0);
  preferredEndpoint = 0;
}

/* -------------------------------------------------------------------------- */
/* Query                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Overpass QL: every parking amenity (node / way / relation) within `radius` of the point, plus
 * street-side parking mapped as `parking:lane` / `parking:both|left|right` on roads. `out center`
 * gives one representative coordinate per area so we can place a single pin.
 */
export function buildOverpassQuery(center: LatLng, radiusMeters: number): string {
  const lat = center.latitude.toFixed(6);
  const lon = center.longitude.toFixed(6);
  const r = Math.round(radiusMeters);
  return (
    `[out:json][timeout:${QUERY_TIMEOUT_S}];(` +
    `nwr["amenity"="parking"](around:${r},${lat},${lon});` +
    `nwr["amenity"="parking_entrance"](around:${r},${lat},${lon});` +
    `way["highway"]["parking:both"]["parking:both"!="no"](around:${r},${lat},${lon});` +
    `way["highway"]["parking:left"]["parking:left"!="no"](around:${r},${lat},${lon});` +
    `way["highway"]["parking:right"]["parking:right"!="no"](around:${r},${lat},${lon});` +
    `way["highway"]["parking:lane:both"]["parking:lane:both"!="no"](around:${r},${lat},${lon});` +
    `);out tags center ${MAX_RESULTS * 2};`
  );
}

type OverpassElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

const STREET_KEYS = ['parking:both', 'parking:left', 'parking:right', 'parking:lane:both', 'parking:lane:left', 'parking:lane:right'];

export function classifyKind(tags: Record<string, string>): ParkingKind {
  const p = tags.parking ?? '';
  if (tags.amenity !== 'parking' && tags.amenity !== 'parking_entrance') {
    if (STREET_KEYS.some((k) => tags[k])) return 'street';
  }
  if (tags.amenity === 'parking_entrance') {
    return p === 'underground' ? 'underground' : 'garage';
  }
  switch (p) {
    case 'surface':
    case 'lane':
      return p === 'lane' ? 'street' : 'lot';
    case 'street_side':
    case 'on_kerb':
    case 'half_on_kerb':
      return 'street';
    case 'multi-storey':
    case 'multi_storey':
    case 'garage':
    case 'garage_boxes':
    case 'carports':
      return 'garage';
    case 'underground':
      return 'underground';
    case 'rooftop':
      return 'rooftop';
    case '':
      return tags.building && tags.building !== 'no' ? 'garage' : 'lot';
    default:
      return 'other';
  }
}

export function classifyFee(tags: Record<string, string>): ParkingFee {
  const fee = (tags.fee ?? '').toLowerCase();
  if (fee === 'no' || fee === 'free' || fee === '0') return 'free';
  if (fee === 'yes' || fee === 'interval' || fee === 'customers' || /^\d/.test(fee)) return 'paid';
  if (tags['fee:conditional'] || tags.charge || tags['charge:conditional']) return 'paid';
  // Street-side lanes carry the fee in parking:*:fee or the orientation-specific keys.
  for (const k of Object.keys(tags)) {
    if (/^parking:(both|left|right|lane).*fee$/.test(k)) {
      const v = tags[k].toLowerCase();
      if (v === 'no') return 'free';
      if (v === 'yes') return 'paid';
    }
  }
  return 'unknown';
}

export function classifyAccess(tags: Record<string, string>): ParkingAccess {
  const a = (tags.access ?? '').toLowerCase();
  if (!a) return tags.amenity === 'parking' ? 'unknown' : 'unknown';
  if (a === 'yes' || a === 'public' || a === 'permissive' || a === 'destination') return 'public';
  if (a === 'customers') return 'customers';
  if (a === 'private' || a === 'no' || a === 'permit' || a === 'employees' || a === 'residents') return 'private';
  return 'unknown';
}

function notesFor(tags: Record<string, string>): string[] {
  const out: string[] = [];
  if (tags.maxheight) out.push(`Max height ${tags.maxheight}`);
  if (tags.surface && tags.surface !== 'asphalt' && tags.surface !== 'paved') out.push(`${cap(tags.surface)} surface`);
  if (tags.maxstay) out.push(`Max stay ${tags.maxstay}`);
  if (tags.supervised === 'yes') out.push('Supervised');
  if (tags.lit === 'yes') out.push('Lit at night');
  if (tags['capacity:disabled']) out.push(`${tags['capacity:disabled']} accessible bays`);
  if (tags['capacity:charging']) out.push(`${tags['capacity:charging']} EV chargers`);
  if (tags.charge) out.push(`Charge: ${tags.charge}`);
  if (tags.park_ride === 'yes') out.push('Park & Ride');
  return out;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ');

export function elementToPlace(el: OverpassElement, center: LatLng): ParkingPlace | null {
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  const tags = el.tags ?? {};
  const kind = classifyKind(tags);
  const point = { latitude: lat, longitude: lon };
  const capacity = tags.capacity && /^\d+$/.test(tags.capacity) ? Number(tags.capacity) : null;
  return {
    id: `${el.type}/${el.id}`,
    name: tags.name ?? tags['name:en'] ?? null,
    kind,
    fee: classifyFee(tags),
    access: classifyAccess(tags),
    latitude: lat,
    longitude: lon,
    distanceMeters: haversineMeters(center, point),
    capacity,
    operator: tags.operator ?? null,
    openingHours: tags.opening_hours ?? null,
    notes: notesFor(tags),
    raw: tags,
  };
}

/** Parse an Overpass JSON payload into sorted, de-duplicated, public-ish places. */
export function parseOverpass(json: unknown, center: LatLng): ParkingPlace[] {
  const elements = (json as { elements?: OverpassElement[] })?.elements ?? [];
  const places: ParkingPlace[] = [];
  const seen = new Set<string>();
  for (const el of elements) {
    const p = elementToPlace(el, center);
    if (!p) continue;
    // Private/staff-only lots are noise for a driver looking for a place to park.
    if (p.access === 'private') continue;
    // Two entrances of the same garage often sit a few metres apart — keep the first.
    const key = `${p.kind}:${p.latitude.toFixed(4)},${p.longitude.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push(p);
  }
  places.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return places.slice(0, MAX_RESULTS);
}

/* -------------------------------------------------------------------------- */
/* Fetch                                                                       */
/* -------------------------------------------------------------------------- */

const USER_AGENT = 'Findr/1.0 (parking-spot app; https://github.com/kainechibuzo/football-proxy)';

async function fetchOverpass(endpoint: string, query: string, signal: AbortSignal): Promise<unknown> {
  // POST with a urlencoded body: a "simple" request that needs no CORS preflight in browsers.
  // We deliberately do not set User-Agent on web (browsers forbid it; Referer identifies us).
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (typeof navigator === 'undefined' || !('userAgent' in navigator) || navigator.product === 'ReactNative') headers['User-Agent'] = USER_AGENT;
  const res = await fetch(endpoint, { method: 'POST', headers, body: `data=${encodeURIComponent(query)}`, signal });
  if (res.status === 429) throw new ParkingError('rate-limited', 'Too many requests');
  if (res.status === 504 || res.status === 408) throw new ParkingError('timeout', 'Gateway timeout');
  if (!res.ok) throw new ParkingError('server', `Overpass HTTP ${res.status}`);
  const json = (await res.json()) as { remark?: string; elements?: unknown[] };
  // Overpass reports "runtime error: Query timed out" with HTTP 200 + remark.
  if (json.remark && /timed out|out of memory/i.test(json.remark) && !(json.elements?.length ?? 0)) throw new ParkingError('timeout', json.remark);
  return json;
}

/**
 * Find parking around `center`. Throws ParkingError. Honors the cache, a minimum inter-call gap,
 * and a 30 s back-off after a 429 — the behaviours the Overpass usage policy asks for.
 */
export async function findNearbyParking(center: LatLng, radiusMeters = DEFAULT_RADIUS_METERS, opts: { force?: boolean } = {}): Promise<ParkingSearchResult> {
  const key = cacheKey(center, radiusMeters);
  const hit = cache.get(key);
  if (hit && !opts.force && Date.now() - hit.result.fetchedAt < CACHE_TTL_MS) {
    return { ...hit.result, cached: true, places: hit.result.places.map((p) => ({ ...p, distanceMeters: haversineMeters(center, p) })) };
  }
  const wait = MIN_INTERVAL_MS - (Date.now() - lastCallAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCallAt = Date.now();

  const query = buildOverpassQuery(center, radiusMeters);
  let lastError: unknown = new ParkingError('rate-limited', 'All parking servers are backing off after rate-limit responses');
  for (let attempt = 0; attempt < OVERPASS_ENDPOINTS.length; attempt++) {
    const idx = (preferredEndpoint + attempt) % OVERPASS_ENDPOINTS.length;
    if (Date.now() < blockedUntil[idx]) continue; // still in its 30 s penalty box
    const endpoint = OVERPASS_ENDPOINTS[idx];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const json = await fetchOverpass(endpoint, query, controller.signal);
      const places = parseOverpass(json, center);
      const result: ParkingSearchResult = { center, radiusMeters, places, fetchedAt: Date.now(), cached: false, endpoint };
      cache.set(key, { result });
      preferredEndpoint = idx; // stick with whoever answered
      return result;
    } catch (e) {
      lastError = e;
      if (e instanceof ParkingError && e.code === 'rate-limited') {
        // A 429 is per-instance: bench this one for 30 s and try the next mirror.
        blockedUntil[idx] = Date.now() + BACKOFF_AFTER_429_MS;
        continue;
      }
      if (e instanceof Error && e.name === 'AbortError') {
        lastError = new ParkingError('timeout', 'Request timed out');
        continue;
      }
      if (e instanceof TypeError) {
        // fetch() TypeError = DNS / offline / CORS.
        lastError = new ParkingError('network', e.message);
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof ParkingError ? lastError : new ParkingError('unknown', lastError instanceof Error ? lastError.message : 'Unknown error');
}

/* -------------------------------------------------------------------------- */
/* Presentation helpers                                                        */
/* -------------------------------------------------------------------------- */

export function kindLabel(kind: ParkingKind): string {
  switch (kind) {
    case 'lot':
      return 'Parking lot';
    case 'garage':
      return 'Parking garage';
    case 'underground':
      return 'Underground garage';
    case 'rooftop':
      return 'Rooftop parking';
    case 'street':
      return 'Street parking';
    default:
      return 'Parking';
  }
}

export function feeLabel(fee: ParkingFee): string {
  return fee === 'free' ? 'Free' : fee === 'paid' ? 'Paid' : 'Fee unknown';
}

export function accessLabel(access: ParkingAccess): string | null {
  return access === 'customers' ? 'Customers only' : access === 'public' ? 'Public' : null;
}

export function placeTitle(p: ParkingPlace): string {
  if (p.name) return p.name;
  if (p.operator) return `${p.operator} · ${kindLabel(p.kind)}`;
  return kindLabel(p.kind);
}
