import React, { useCallback, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons, Feather, MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { SpotMap, type SpotMapApi } from '@/components/map';
import { TabBar } from '@/components/TabBar';
import { Button, Card, IconButton, Txt } from '@/components/ui';
import { useWebStatusBar } from '@/components/PhoneFrame';
import { describeLocationError } from '@/lib/location';
import { useRouteEstimate } from '@/lib/useRouteEstimate';
import { useApp } from '@/store/AppStore';
import { colors, shadows } from '@/theme';

const SHEET_HEIGHT = 196;

/** 7. Map / Navigate */
export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentSpot } = useApp();
  const spot = currentSpot;
  const { setLight } = useWebStatusBar();
  const { fix, estimate, error, loading } = useRouteEstimate(spot, { watch: true });
  const mapApi = useRef<SpotMapApi | null>(null);
  const onMapReady = useCallback((api: SpotMapApi) => {
    mapApi.current = api;
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      setLight(false);
    }, [setLight]),
  );

  const headline = (() => {
    if (!spot) return 'No spot saved yet';
    if (estimate) return `${estimate.walkText} walk · ${estimate.distanceText}`;
    if (loading) return 'Locating you…';
    if (error) return describeLocationError(error).title;
    return 'Distance unavailable';
  })();

  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBase }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        <SpotMap
          spot={spot ? { latitude: spot.latitude, longitude: spot.longitude } : null}
          user={fix}
          routeStyle="solid"
          bottomPadding={SHEET_HEIGHT}
          topPadding={insets.top}
          style={StyleSheet.absoluteFill}
          onReady={onMapReady}
        />

        {/* Floating right controls */}
        <View style={[styles.controls, { top: insets.top + 8 }]}>
          <IconButton size={38} bg="#fff" style={styles.fab} onPress={() => spot && router.push({ pathname: '/spot/[id]', params: { id: spot.id } })} accessibilityLabel="Spot details">
            <Feather name="info" size={17} color={colors.primary} />
          </IconButton>
          <IconButton size={38} bg="#fff" style={[styles.fab, { marginTop: 10 }]} onPress={() => mapApi.current?.recenter()} accessibilityLabel="Recenter map">
            <MaterialIcons name="navigation" size={18} color={colors.primary} />
          </IconButton>
        </View>

        {/* Bottom sheet */}
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Txt weight="semibold" size={13} numberOfLines={1} style={{ flex: 1, marginRight: 8 }}>
              {headline}
            </Txt>
            <MaterialIcons name="directions" size={20} color={colors.primary} />
          </View>

          {spot ? (
            <Card style={styles.addressCard}>
              <Ionicons name="location-outline" size={18} color={colors.text} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Txt weight="semibold" size={13} numberOfLines={1}>
                  {spot.name}
                </Txt>
                <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }} numberOfLines={1}>
                  {spot.addressLine2}
                </Txt>
              </View>
            </Card>
          ) : (
            <Card style={styles.addressCard}>
              <Ionicons name="car-outline" size={18} color={colors.textSecondary} style={{ marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Txt weight="semibold" size={13}>
                  Mark a spot to see it here
                </Txt>
                <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }}>
                  Your parked car will appear on the map
                </Txt>
              </View>
            </Card>
          )}

          {spot ? (
            <Button
              title="Start Directions"
              icon={<MaterialIcons name="directions-walk" size={18} color="#fff" />}
              onPress={() => router.push({ pathname: '/directions', params: { id: spot.id } })}
            />
          ) : (
            <Button title="Mark My Spot" onPress={() => router.replace('/(tabs)/home')} />
          )}
        </View>
      </View>
      <TabBar active="map" />
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    position: 'absolute',
    right: 14,
  },
  fab: {
    ...shadows.card,
  },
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
    paddingBottom: 16,
    ...shadows.float,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  addressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
});
