import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { CarBadge, PinGlyph } from '@/icons/Brand';
import { latToTileY, lonToTileX, regionForPoints, zoomForRegion, type LatLng } from '@/lib/geo';
import { colors } from '@/theme';
import { Txt } from '@/components/ui';
import { OSM_ATTRIBUTION, OSM_MAX_ZOOM, OSM_TILE_URL, type SpotMapProps } from './types';

const TILE = 256;

/**
 * Web map: a minimal OpenStreetMap "slippy map" renderer (tiles + overlays).
 *
 * react-native-maps has no web implementation, and pulling in Leaflet/MapLibre would add a
 * large web-only dependency. For the browser preview a static, auto-fitted tile grid is enough:
 * it shows the real neighbourhood, the real route line and both markers at true positions.
 */
export function SpotMap({
  spot,
  user,
  waypoints = [],
  places = [],
  selectedPlaceId = null,
  onPlacePress,
  routeTo = null,
  routeStyle = 'solid',
  bottomPadding = 0,
  topPadding = 0,
  style,
  onReady,
}: SpotMapProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [nudge, setNudge] = useState(0); // bump to re-run the fit (recenter)

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((p) => (p.w === width && p.h === height ? p : { w: width, h: height }));
  }, []);

  const points = useMemo(() => [spot, user, ...waypoints, ...(spot ? [] : places)].filter((p): p is LatLng => !!p), [spot, user, waypoints, places]);

  const recenter = useCallback(() => setNudge((n) => n + 1), []);
  useEffect(() => {
    onReady?.({ recenter });
  }, [onReady, recenter]);

  const view = useMemo(() => {
    if (size.w === 0 || size.h === 0 || points.length === 0) return null;
    // Fit region inside the part of the viewport not covered by floating UI.
    const usableH = Math.max(120, size.h - bottomPadding - topPadding);
    const region = points.length === 1 ? { ...points[0], latitudeDelta: 0.006, longitudeDelta: 0.006 } : regionForPoints(points, 1.8);
    const zoom = zoomForRegion(region, size.w, usableH, OSM_MAX_ZOOM);
    // World pixel coordinates of the region centre; shift so the centre lands in the usable area.
    const cx = lonToTileX(region.longitude, zoom) * TILE;
    const cy = latToTileY(region.latitude, zoom) * TILE;
    const originX = cx - size.w / 2;
    const originY = cy - (topPadding + usableH / 2);
    return { zoom, originX, originY };
    // `nudge` intentionally re-triggers this memo for recenter().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, points, bottomPadding, topPadding, nudge]);

  const project = useCallback(
    (p: LatLng) => {
      if (!view) return { x: 0, y: 0 };
      return {
        x: lonToTileX(p.longitude, view.zoom) * TILE - view.originX,
        y: latToTileY(p.latitude, view.zoom) * TILE - view.originY,
      };
    },
    [view],
  );

  const tiles = useMemo(() => {
    if (!view) return [];
    const n = 2 ** view.zoom;
    const x0 = Math.floor(view.originX / TILE);
    const y0 = Math.floor(view.originY / TILE);
    const x1 = Math.floor((view.originX + size.w) / TILE);
    const y1 = Math.floor((view.originY + size.h) / TILE);
    const out: { key: string; uri: string; left: number; top: number }[] = [];
    for (let ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty >= n) continue;
      for (let tx = x0; tx <= x1; tx++) {
        const wrapped = ((tx % n) + n) % n; // wrap longitude
        out.push({
          key: `${view.zoom}/${tx}/${ty}`,
          uri: OSM_TILE_URL.replace('{z}', String(view.zoom)).replace('{x}', String(wrapped)).replace('{y}', String(ty)),
          left: tx * TILE - view.originX,
          top: ty * TILE - view.originY,
        });
      }
    }
    return out;
  }, [view, size]);

  const u = user && view ? project(user) : null;
  const s = spot && view ? project(spot) : null;
  const w = view ? waypoints.map(project) : [];
  const r = routeTo && view ? project(routeTo) : null;
  const pathPoints = u && r ? `${u.x},${u.y} ${r.x},${r.y}` : u && s ? [u, ...w, s].map((p) => `${p.x},${p.y}`).join(' ') : null;
  const pls = view ? places.map((pl) => ({ pl, pt: project(pl) })) : [];

  return (
    <View style={[styles.wrap, style]} onLayout={onLayout}>
      {tiles.map((t) => (
        <Image key={t.key} source={{ uri: t.uri }} style={[styles.tile, { left: t.left, top: t.top }]} accessibilityIgnoresInvertColors />
      ))}

      {pathPoints ? (
        <Svg style={StyleSheet.absoluteFill} width={size.w} height={size.h} pointerEvents="none">
          <Polyline
            points={pathPoints}
            fill="none"
            stroke={colors.primary}
            strokeWidth={routeStyle === 'dashed' ? 4 : 5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={routeStyle === 'dashed' ? '10 8' : undefined}
          />
        </Svg>
      ) : null}

      {pls.map(({ pl, pt }) => {
        const active = pl.id === selectedPlaceId;
        const size = active ? 30 : 24;
        return (
          <Pressable
            key={pl.id}
            onPress={() => onPlacePress?.(pl)}
            accessibilityRole="button"
            accessibilityLabel={pl.title}
            style={[styles.placeWrap, { left: pt.x - size / 2, top: pt.y - size - 6, zIndex: active ? 10 : 1 }]}
          >
            <View style={[styles.place, { width: size, height: size }, active && styles.placeActive, pl.tone === 'free' && styles.placeFree, pl.tone === 'paid' && styles.placePaid]}>
              <Txt size={active ? 11 : 10} weight="bold" color="#fff">
                P
              </Txt>
            </View>
            <View style={[styles.placeTip, pl.tone === 'free' && { borderTopColor: colors.successDark }, pl.tone === 'paid' && { borderTopColor: colors.primary }]} />
          </Pressable>
        );
      })}

      {w.map((p, i) => (
        <View key={i} style={[styles.checkpoint, { left: p.x - 11, top: p.y - 11 }]} pointerEvents="none" accessibilityLabel={`Checkpoint ${w.length - i}`}>
          <Txt size={10} weight="bold" color="#fff">
            {w.length - i}
          </Txt>
        </View>
      ))}

      {u ? (
        <View style={[styles.userHalo, { left: u.x - 18, top: u.y - 18 }]} pointerEvents="none">
          <View style={styles.userDot} />
        </View>
      ) : null}

      {s ? (
        routeStyle === 'solid' ? (
          <View style={[styles.carMarker, { left: s.x - 22, top: s.y - 44 - 10 }]} pointerEvents="none">
            <CarBadge size={44} />
            <View style={styles.carStem} />
          </View>
        ) : (
          <View style={[styles.pin, { left: s.x - 13, top: s.y - 34 }]} pointerEvents="none">
            <PinGlyph size={26} />
          </View>
        )
      ) : null}

      {points.length === 0 ? (
        <View style={styles.empty} pointerEvents="none">
          <Txt size={12} color={colors.textSecondary} center>
            Waiting for location…
          </Txt>
        </View>
      ) : null}

      <View style={[styles.attribution, { bottom: bottomPadding + 4 }]} pointerEvents="none">
        <Txt size={9} color={colors.textSecondary}>
          {OSM_ATTRIBUTION}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.mapBase },
  tile: { position: 'absolute', width: TILE, height: TILE },
  userHalo: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(21, 101, 192, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: '#fff',
  },
  placeWrap: { position: 'absolute', alignItems: 'center' },
  place: {
    borderRadius: 6,
    backgroundColor: colors.textSecondary,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeFree: { backgroundColor: colors.successDark },
  placePaid: { backgroundColor: colors.primary },
  placeActive: { borderRadius: 8, borderColor: colors.accent, borderWidth: 3 },
  placeTip: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.textSecondary,
    marginTop: -1,
  },
  checkpoint: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carMarker: { position: 'absolute', alignItems: 'center' },
  carStem: {
    width: 4,
    height: 12,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: -2,
  },
  pin: { position: 'absolute' },
  empty: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  attribution: {
    position: 'absolute',
    right: 6,
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
});
