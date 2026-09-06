import React from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons, MaterialIcons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SpotMap } from '@/components/map';
import { useWebStatusBar } from '@/components/PhoneFrame';
import { Button, IconButton, Txt } from '@/components/ui';
import { describeLocationError } from '@/lib/location';
import { useRouteEstimate } from '@/lib/useRouteEstimate';
import { useApp } from '@/store/AppStore';
import { colors, shadows } from '@/theme';

const SHEET_HEIGHT = 150;

/** Open the platform maps app with walking directions to the spot (turn-by-turn navigation). */
function openExternalDirections(lat: number, lon: number, label: string) {
  const q = `${lat},${lon}`;
  const name = encodeURIComponent(label);
  const url =
    Platform.OS === 'ios'
      ? `maps://?daddr=${q}&dirflg=w&q=${name}` // Apple Maps, walking
      : Platform.OS === 'android'
        ? `google.navigation:q=${q}&mode=w` // Google Maps navigation intent, walking
        : `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=;${lat}%2C${lon}`;
  const fallback = `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=walking`;
  Linking.openURL(url).catch(() => Linking.openURL(fallback));
}

/** 8. Directions */
export default function DirectionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { spots, currentSpot } = useApp();
  const spot = spots.find((s) => s.id === id) ?? currentSpot ?? spots[0] ?? null;
  const { setLight } = useWebStatusBar();
  const { fix, estimate, error, loading, waypoints } = useRouteEstimate(spot, { watch: true });

  useFocusEffect(
    React.useCallback(() => {
      setLight(true);
    }, [setLight]),
  );

  const statusLine = loading ? 'Locating you…' : error ? describeLocationError(error).title : 'Distance unavailable';

  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBase }}>
      <StatusBar style="light" />

      {/* Blue header */}
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <View style={styles.routeRow}>
          <IconButton onPress={() => router.back()} style={{ marginLeft: -8, marginRight: 2 }} accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </IconButton>
          <View style={{ flex: 1 }}>
            <View style={styles.field}>
              <View style={styles.dot} />
              <View style={{ flex: 1 }}>
                <Txt size={11} weight="semibold" color="#fff">
                  Your Location
                </Txt>
                <Txt size={10} color="rgba(255,255,255,0.8)" numberOfLines={1}>
                  {fix ? 'Current Location' : loading ? 'Locating…' : 'Location unavailable'}
                </Txt>
              </View>
            </View>
            <View style={[styles.field, { marginTop: 8 }]}>
              <Ionicons name="location-sharp" size={13} color="#fff" style={{ width: 16 }} />
              <View style={{ flex: 1 }}>
                <Txt size={11} weight="semibold" color="#fff" numberOfLines={1}>
                  {spot?.name ?? 'No spot saved'}
                </Txt>
                <Txt size={10} color="rgba(255,255,255,0.8)" numberOfLines={1}>
                  {spot?.addressLine2 ?? 'Mark a spot first'}
                </Txt>
              </View>
            </View>
          </View>
          <IconButton onPress={() => {}} style={{ marginRight: -8 }} accessibilityLabel="Swap origin and destination">
            <Feather name="repeat" size={16} color="#fff" style={{ transform: [{ rotate: '90deg' }] }} />
          </IconButton>
        </View>

        <View style={styles.stats}>
          <View style={styles.stat}>
            <MaterialIcons name="directions-walk" size={14} color="#fff" />
            <Txt size={11} weight="semibold" color="#fff" style={{ marginLeft: 4 }}>
              {estimate?.walkText ?? '—'}
            </Txt>
          </View>
          <View style={styles.stat}>
            <Ionicons name="car" size={14} color="#fff" />
            <Txt size={11} weight="semibold" color="#fff" style={{ marginLeft: 4 }}>
              {estimate?.driveText ?? '—'}
            </Txt>
          </View>
          <View style={styles.stat}>
            <Ionicons name="bicycle" size={15} color="#fff" />
            <Txt size={11} weight="semibold" color="#fff" style={{ marginLeft: 4 }}>
              {estimate?.bikeText ?? '—'}
            </Txt>
          </View>
        </View>
      </View>

      {/* Map */}
      <View style={{ flex: 1 }}>
        <SpotMap
          spot={spot ? { latitude: spot.latitude, longitude: spot.longitude } : null}
          user={fix}
          waypoints={waypoints}
          routeStyle="dashed"
          bottomPadding={SHEET_HEIGHT}
          style={StyleSheet.absoluteFill}
        />

        {/* Bottom card */}
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {estimate ? (
            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
              <Txt weight="bold" size={15}>
                {estimate.walkText}{' '}
              </Txt>
              <Txt size={13} color={colors.textSecondary}>
                ({estimate.distanceText})
              </Txt>
            </View>
          ) : (
            <Txt weight="bold" size={15}>
              {statusLine}
            </Txt>
          )}
          <Txt size={12} color={colors.textSecondary} style={{ marginTop: 2, marginBottom: 14 }} numberOfLines={1}>
            {estimate
              ? `Walking estimate to ${spot?.name ?? 'your spot'}${waypoints.length > 0 ? ` via ${waypoints.length} checkpoint${waypoints.length === 1 ? '' : 's'}` : ''}`
              : spot
                ? `To ${spot.name}`
                : 'Save a spot to get directions'}
          </Txt>
          <Button
            title="Start"
            icon={<MaterialIcons name="directions-walk" size={18} color="#fff" />}
            disabled={!spot}
            style={!spot ? { opacity: 0.5 } : undefined}
            onPress={() => spot && openExternalDirections(spot.latitude, spot.longitude, spot.name)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#fff',
    marginRight: 8,
    marginLeft: 2,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingHorizontal: 6,
  },
  stat: { flexDirection: 'row', alignItems: 'center', marginRight: 26 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: SHEET_HEIGHT,
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 16,
    ...shadows.float,
  },
});
