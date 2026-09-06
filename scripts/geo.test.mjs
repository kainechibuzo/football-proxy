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
for (const f of ['geo', 'spotTime']) {
  const src = readFileSync(`${ROOT}/src/lib/${f}.ts`, 'utf8').replace(/import type .*\n/g, 'type Spot = { savedAt: string };\n');
  writeFileSync(`${OUT}/${f}.ts`, src);
}
execSync(`cd ${ROOT} && npx tsc --ignoreConfig --module esnext --target es2022 --moduleResolution bundler --skipLibCheck --outDir ${OUT} ${OUT}/geo.ts ${OUT}/spotTime.ts`, { stdio: 'inherit' });

const geo = await import(`${OUT}/geo.js`);
const st = await import(`${OUT}/spotTime.js`);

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

console.log('geo/spotTime unit tests: ALL PASSED');
