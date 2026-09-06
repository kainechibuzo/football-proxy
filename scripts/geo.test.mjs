// Unit tests for the pure geo/time helpers (transpiles the TS source, then asserts).
// Run with: npm run test:geo
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';

import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'node_modules', '.cache', 'geo-test');
mkdirSync(OUT, { recursive: true });
for (const f of ['geo', 'spotTime', 'parking']) {
  const src = readFileSync(`${ROOT}/src/lib/${f}.ts`, 'utf8')
    .replace(/import type .*\n/g, 'type Spot = { savedAt: string };\n')
    .replace("from './geo'", "from './geo.js'");
  writeFileSync(`${OUT}/${f}.ts`, src);
}
execSync(`cd ${ROOT} && npx tsc --ignoreConfig --module esnext --target es2022 --moduleResolution bundler --skipLibCheck --outDir ${OUT} ${OUT}/geo.ts ${OUT}/spotTime.ts ${OUT}/parking.ts`, { stdio: 'inherit' });

const geo = await import(`${OUT}/geo.js`);
const st = await import(`${OUT}/spotTime.js`);
const parking = await import(`${OUT}/parking.js`);

// --- haversine: Ferry Building → Salesforce Tower, SF (≈ 0.65 km) ---
const ferry = { latitude: 37.7955, longitude: -122.3937 };
const sfTower = { latitude: 37.7897, longitude: -122.3972 };
const d = geo.haversineMeters(ferry, sfTower);
assert.ok(d > 600 && d < 760, `haversine SF ${d}`);
assert.equal(geo.haversineMeters(ferry, ferry), 0);

// --- London → Paris ≈ 343.5 km (textbook value) ---
const lon = { latitude: 51.5074, longitude: -0.1278 };
const par = { latitude: 48.8566, longitude: 2.3522 };
const lp = geo.haversineMeters(lon, par) / 1000;
assert.ok(Math.abs(lp - 343.5) < 2, `London-Paris ${lp}`);

// --- Lagos sanity: ~1 km east-west along the same latitude ---
const a = { latitude: 6.455, longitude: 3.3841 };
const b = { latitude: 6.455, longitude: 3.3931 };
const ab = geo.haversineMeters(a, b);
assert.ok(ab > 980 && ab < 1010, `lagos 1km ${ab}`);

// --- formatting, both units ---
assert.equal(geo.formatDistance(50, 'Miles'), '160 ft');
assert.equal(geo.formatDistance(482.8, 'Miles'), '0.3 miles');
assert.equal(geo.formatDistance(1609.344, 'Miles'), '1.0 miles');
assert.equal(geo.formatDistance(20000, 'Miles'), '12 miles');
assert.equal(geo.formatDistance(50, 'Kilometers'), '50 m');
assert.equal(geo.formatDistance(482.8, 'Kilometers'), '0.5 km');
assert.equal(geo.formatDistance(1000, 'Kilometers'), '1.0 km');
assert.equal(geo.formatDistance(20000, 'Kilometers'), '20 km');
// same physical distance, unit toggle converts (0.3 mi == 0.48 km)
const m = 0.3 * 1609.344;
assert.equal(geo.formatDistance(m, 'Miles'), '0.3 miles');
assert.equal(geo.formatDistance(m, 'Kilometers'), '0.5 km');

// --- duration ---
assert.equal(geo.formatDuration(0), '1 min');
assert.equal(geo.formatDuration(299), '5 min');
assert.equal(geo.formatDuration(3600), '1 hr');
assert.equal(geo.formatDuration(4321), '1 hr 13 min');
const walk = geo.travelSeconds(geo.estimatedRouteMeters(ferry, sfTower), geo.WALKING_SPEED_MPS);
assert.ok(walk > 500 && walk < 760, `walk secs ${walk}`);

// --- bearing ---
assert.ok(Math.abs(geo.bearingDegrees({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 }) - 0) < 0.01);
assert.ok(Math.abs(geo.bearingDegrees({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }) - 90) < 0.01);

// --- region + slippy-tile maths (known OSM tile for SF Ferry Building at z15 = 5242/12664) ---
const r = geo.regionForPoints([ferry, sfTower]);
assert.ok(r.latitude > 37.789 && r.latitude < 37.796);
assert.ok(r.latitudeDelta >= 0.004);
// Independent reference: the canonical OSM slippy-map formula (wiki.openstreetmap.org/wiki/Slippy_map_tilenames)
const refX = (lonDeg, z) => Math.floor(((lonDeg + 180) / 360) * 2 ** z);
const refY = (latDeg, z) => {
  const latRad = (latDeg * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * 2 ** z);
};
for (const [lat, lng, z] of [[37.7955, -122.3937, 15], [6.455, 3.3841, 17], [51.5074, -0.1278, 12], [-33.8688, 151.2093, 10]]) {
  assert.equal(Math.floor(geo.lonToTileX(lng, z)), refX(lng, z), `tileX ${lat},${lng}@${z}`);
  assert.equal(Math.floor(geo.latToTileY(lat, z)), refY(lat, z), `tileY ${lat},${lng}@${z}`);
}
// Round trip: inverse mercator of our forward projection returns the input.
const invLon = (x, z) => (x / 2 ** z) * 360 - 180;
const invLat = (y, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;
assert.ok(Math.abs(invLon(geo.lonToTileX(3.3841, 17), 17) - 3.3841) < 1e-9);
assert.ok(Math.abs(invLat(geo.latToTileY(6.455, 17), 17) - 6.455) < 1e-9);
const z = geo.zoomForRegion(r, 390, 600);
assert.ok(z >= 14 && z <= 18, `zoom ${z}`);

// --- multi-leg path (checkpoints): via a waypoint is never shorter than direct; degenerate paths are 0 ---
const mid = { latitude: 37.7930, longitude: -122.3900 }; // off the straight line
const direct = geo.estimatedPathMeters([ferry, sfTower]);
assert.equal(direct, geo.estimatedRouteMeters(ferry, sfTower));
assert.ok(geo.estimatedPathMeters([ferry, mid, sfTower]) > direct, 'via waypoint should be longer');
assert.equal(geo.estimatedPathMeters([ferry]), 0);
assert.equal(geo.estimatedPathMeters([]), 0);
assert.equal(geo.estimatedPathMeters([ferry, ferry, sfTower]), direct, 'zero-length leg adds nothing');

// --- spotTime grouping ---
const now = new Date('2026-09-06T15:00:00');
const iso = (x) => new Date(x).toISOString();
assert.equal(st.groupForSpot({ savedAt: iso('2026-09-06T09:41:00') }, now), 'Today');
assert.equal(st.groupForSpot({ savedAt: iso('2026-09-05T18:15:00') }, now), 'Yesterday');
assert.equal(st.groupForSpot({ savedAt: iso('2026-09-02T12:00:00') }, now), 'This Week');
assert.equal(st.groupForSpot({ savedAt: iso('2026-08-20T12:00:00') }, now), 'Earlier');
assert.match(st.timeLabelForSpot({ savedAt: iso('2026-09-05T18:15:00') }, now), /^Yesterday, /);
assert.match(st.savedLabelForSpot({ savedAt: iso('2026-09-06T09:41:00') }, now), /^Today, /);

// --- parking: OSM tag classification ---
assert.equal(parking.classifyKind({ amenity: 'parking' }), 'lot');
assert.equal(parking.classifyKind({ amenity: 'parking', parking: 'surface' }), 'lot');
assert.equal(parking.classifyKind({ amenity: 'parking', parking: 'multi-storey' }), 'garage');
assert.equal(parking.classifyKind({ amenity: 'parking', building: 'parking' }), 'garage');
assert.equal(parking.classifyKind({ amenity: 'parking', parking: 'underground' }), 'underground');
assert.equal(parking.classifyKind({ amenity: 'parking', parking: 'street_side' }), 'street');
assert.equal(parking.classifyKind({ amenity: 'parking', parking: 'lane' }), 'street');
assert.equal(parking.classifyKind({ highway: 'residential', 'parking:both': 'lane' }), 'street');
assert.equal(parking.classifyKind({ amenity: 'parking_entrance', parking: 'underground' }), 'underground');
assert.equal(parking.classifyFee({ fee: 'no' }), 'free');
assert.equal(parking.classifyFee({ fee: 'yes' }), 'paid');
assert.equal(parking.classifyFee({ fee: 'interval' }), 'paid');
assert.equal(parking.classifyFee({ charge: '2 EUR/h' }), 'paid');
assert.equal(parking.classifyFee({ highway: 'residential', 'parking:both': 'lane', 'parking:both:fee': 'no' }), 'free');
assert.equal(parking.classifyFee({ amenity: 'parking' }), 'unknown');
assert.equal(parking.classifyAccess({ access: 'customers' }), 'customers');
assert.equal(parking.classifyAccess({ access: 'private' }), 'private');
assert.equal(parking.classifyAccess({ access: 'yes' }), 'public');
assert.equal(parking.classifyAccess({}), 'unknown');

// --- parking: Overpass payload → sorted, deduped, private filtered ---
const centre = { latitude: 6.4281, longitude: 3.4219 };
const payload = {
  elements: [
    { type: 'way', id: 1, center: { lat: 6.4300, lon: 3.4219 }, tags: { amenity: 'parking', name: 'Far Lot', fee: 'yes', capacity: '120' } },
    { type: 'node', id: 2, lat: 6.4285, lon: 3.4219, tags: { amenity: 'parking', parking: 'multi-storey', fee: 'no', maxheight: '2.1' } },
    { type: 'node', id: 3, lat: 6.4285, lon: 3.42191, tags: { amenity: 'parking_entrance' } }, // duplicate-ish garage entrance (same cell, kind garage)
    { type: 'way', id: 4, center: { lat: 6.4290, lon: 3.4219 }, tags: { amenity: 'parking', access: 'private' } },
    { type: 'relation', id: 5, tags: { amenity: 'parking' } }, // no coords → dropped
    { type: 'way', id: 6, center: { lat: 6.4283, lon: 3.4230 }, tags: { highway: 'residential', name: 'Ozumba Mbadiwe', 'parking:right': 'street_side', 'parking:right:fee': 'yes' } },
  ],
};
const places = parking.parseOverpass(payload, centre);
assert.deepEqual(places.map((p) => p.id), ['node/2', 'way/6', 'way/1'], `order ${places.map((p) => p.id)}`);
assert.equal(places[0].kind, 'garage');
assert.equal(places[0].fee, 'free');
assert.deepEqual(places[0].notes, ['Max height 2.1']);
assert.equal(places[1].kind, 'street');
assert.equal(places[1].fee, 'paid');
assert.equal(places[2].capacity, 120);
assert.ok(places[0].distanceMeters < places[1].distanceMeters && places[1].distanceMeters < places[2].distanceMeters);
assert.equal(parking.placeTitle(places[0]), 'Parking garage');
assert.equal(parking.placeTitle(places[2]), 'Far Lot');

// --- parking: query + cache key ---
const q = parking.buildOverpassQuery(centre, 800);
assert.match(q, /^\[out:json\]\[timeout:\d+\];\(/);
assert.match(q, /nwr\["amenity"="parking"\]\(around:800,6\.428100,3\.421900\)/);
assert.match(q, /"parking:both"/);
assert.match(q, /out tags center \d+;$/);
assert.equal(parking.cacheKey(centre, 800), parking.cacheKey({ latitude: 6.4282, longitude: 3.4218 }, 800), 'same block → same key');
assert.notEqual(parking.cacheKey(centre, 800), parking.cacheKey(centre, 1500));
assert.notEqual(parking.cacheKey(centre, 800), parking.cacheKey({ latitude: 6.44, longitude: 3.4219 }, 800));

// --- parking: fetch behaviour with a fake fetch (cache hit, 429 → mirror, back-off) ---
{
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(url);
    if (calls.length === 1) return { ok: false, status: 429, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => payload };
  };
  parking._resetParkingCache();
  const r1 = await parking.findNearbyParking(centre, 800);
  assert.equal(r1.cached, false);
  assert.equal(calls.length, 2, '429 on first endpoint falls over to the next mirror');
  assert.notEqual(new URL(calls[0]).host, new URL(calls[1]).host);
  assert.equal(r1.endpoint, calls[1]);
  const r2 = await parking.findNearbyParking({ latitude: 6.4282, longitude: 3.4218 }, 800);
  assert.equal(r2.cached, true, 'same block served from cache');
  assert.equal(calls.length, 2);
  // A different cell: the benched primary is skipped, the mirror that answered is used directly.
  const r3 = await parking.findNearbyParking({ latitude: 6.5, longitude: 3.5 }, 800);
  assert.equal(r3.cached, false);
  assert.equal(calls.length, 3);
  assert.equal(new URL(calls[2]).host, new URL(calls[1]).host, 'sticks with the mirror while primary is benched');
  // Every endpoint 429s → rate-limited error; the next call makes NO network requests (all benched).
  parking._resetParkingCache();
  calls.length = 0;
  globalThis.fetch = async (url) => {
    calls.push(url);
    return { ok: false, status: 429, json: async () => ({}) };
  };
  await assert.rejects(() => parking.findNearbyParking(centre, 400), (e) => e.code === 'rate-limited');
  assert.equal(calls.length, parking.OVERPASS_ENDPOINTS.length, 'tried every mirror once');
  await assert.rejects(() => parking.findNearbyParking({ latitude: 7, longitude: 4 }, 400), (e) => e.code === 'rate-limited');
  assert.equal(calls.length, parking.OVERPASS_ENDPOINTS.length, 'no calls while all are backing off');
  // Overpass "timed out" remark with HTTP 200 → timeout error (falls through all mirrors).
  parking._resetParkingCache();
  calls.length = 0;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ remark: 'runtime error: Query timed out in "query" at line 1', elements: [] }) });
  await assert.rejects(() => parking.findNearbyParking(centre, 400), (e) => e.code === 'timeout');
  // Offline → network error.
  parking._resetParkingCache();
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(() => parking.findNearbyParking(centre, 400), (e) => e.code === 'network');
  parking._resetParkingCache();
}

console.log('geo/spotTime/parking unit tests: ALL PASSED');
