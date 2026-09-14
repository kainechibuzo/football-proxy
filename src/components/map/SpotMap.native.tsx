import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, UrlTile, PROVIDER_DEFAULT, type Region } from 'react-native-maps';
import { CarBadge, PinGlyph } from '@/icons/Brand';
import { regionForPoints } from '@/lib/geo';
import { colors } from '@/theme';
import { Txt } from '@/components/ui';
import { OSM_ATTRIBUTION, OSM_MAX_ZOOM, OSM_TILE_URL, type SpotMapProps } from './types';

/**
 * Native map for iOS / Android.
 *
 * Uses the platform's default map view (Apple Maps on iOS, Google Maps SDK on Android — no API key
 * needed for the tile overlay path) and draws OpenStreetMap raster tiles on top with
 * `shouldReplaceMapContent`, so the underlying provider's own tiles are never requested.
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
  const mapRef = useRef<MapView>(null);

  // Frame: user + car + checkpoints, or user + places when browsing parking.
  const points = useMemo(
    () => [spot, user, ...waypoints, ...(spot ? [] : places)].filter((p): p is NonNullable<typeof p> => !!p),
    [spot, user, waypoints, places],
  );
  // Polyline order: you → most recent checkpoint → … → car (or straight to a selected place).
  const path = useMemo(() => {
    if (!user) return [];
    if (routeTo) return [user, routeTo];
    return spot ? [user, ...waypoints, spot] : [];
  }, [spot, user, waypoints, routeTo]);

  const initialRegion = useMemo<Region>(() => {
    if (points.length === 0) {
      // World-ish default until we know anything; recenter() will fix it up.
      return { latitude: 20, longitude: 0, latitudeDelta: 80, longitudeDelta: 80 };
    }
    return regionForPoints(points);
  }, [points]);

  const recenter = useCallback(() => {
    if (!mapRef.current || points.length === 0) return;
    if (points.length === 1) {
      mapRef.current.animateToRegion({ ...points[0], latitudeDelta: 0.006, longitudeDelta: 0.006 }, 400);
      return;
    }
    mapRef.current.fitToCoordinates(points, {
      edgePadding: { top: 80 + topPadding, right: 60, bottom: 80 + bottomPadding, left: 60 },
      animated: true,
    });
  }, [points, bottomPadding, topPadding]);

  // Re-fit whenever the set of points changes (first fix arrives, spot changes, …).
  useEffect(() => {
    const t = setTimeout(recenter, 50);
    return () => clearTimeout(t);
  }, [recenter]);

  useEffect(() => {
    onReady?.({ recenter });
  }, [onReady, recenter]);

  return (
    <View style={[styles.wrap, style]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={initialRegion}
        mapType={Platform.OS === 'android' ? 'none' : 'standard'}
        rotateEnabled={false}
        pitchEnabled={false}
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsCompass={false}
        toolbarEnabled={false}
        // We render our own "you are here" marker so it matches the design.
        showsUserLocation={false}
        onMapReady={recenter}
      >
        <UrlTile urlTemplate={OSM_TILE_URL} maximumZ={OSM_MAX_ZOOM} shouldReplaceMapContent tileSize={256} zIndex={-1} />

        {path.length >= 2 ? (
          <Polyline
            coordinates={path}
            strokeColor={colors.primary}
            strokeWidth={routeStyle === 'dashed' ? 4 : 5}
            lineDashPattern={routeStyle === 'dashed' ? [10, 8] : undefined}
            lineCap="round"
          />
        ) : null}

        {user ? (
          <Marker coordinate={user} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title="You are here">
            <View style={styles.userHalo}>
              <View style={styles.userDot} />
            </View>
          </Marker>
        ) : null}

        {places.map((pl) => {
          const active = pl.id === selectedPlaceId;
          return (
            <Marker
              key={pl.id}
              coordinate={pl}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={active}
              title={pl.title}
              onPress={() => onPlacePress?.(pl)}
              zIndex={active ? 10 : 1}
            >
              <View style={[styles.place, active && styles.placeActive, pl.tone === 'free' && styles.placeFree, pl.tone === 'paid' && styles.placePaid]}>
                <Txt size={active ? 11 : 10} weight="bold" color="#fff">
                  P
                </Txt>
              </View>
              <View style={[styles.placeTip, pl.tone === 'free' && { borderTopColor: colors.successDark }, pl.tone === 'paid' && { borderTopColor: colors.primary }]} />
            </Marker>
          );
        })}

        {waypoints.map((w, i) => (
          <Marker key={`${w.latitude},${w.longitude}`} coordinate={w} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title={`Checkpoint ${waypoints.length - i}`}>
            <View style={styles.checkpoint}>
              <Txt size={10} weight="bold" color="#fff">
                {waypoints.length - i}
              </Txt>
            </View>
          </Marker>
        ))}

        {spot ? (
          <Marker coordinate={spot} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={false} title="Your car">
            {routeStyle === 'solid' ? (
              <View style={styles.carMarker}>
                <CarBadge size={44} />
                <View style={styles.carStem} />
              </View>
            ) : (
              <PinGlyph size={26} />
            )}
          </Marker>
        ) : null}
      </MapView>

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
  userHalo: {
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
  place: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: colors.textSecondary,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeFree: { backgroundColor: colors.successDark },
  placePaid: { backgroundColor: colors.primary },
  placeActive: { width: 30, height: 30, borderRadius: 8, borderColor: colors.accent, borderWidth: 3 },
  placeTip: {
    alignSelf: 'center',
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
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carMarker: { alignItems: 'center' },
  carStem: {
    width: 4,
    height: 12,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: -2,
  },
  attribution: {
    position: 'absolute',
    right: 6,
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
  },
});
