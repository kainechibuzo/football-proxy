import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather, MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { MapCanvas, ROUTE_POINTS } from '@/components/MapCanvas';
import { TabBar } from '@/components/TabBar';
import { Button, Card, IconButton, Txt } from '@/components/ui';
import { CarBadge } from '@/icons/Brand';
import { useWebStatusBar } from '@/components/PhoneFrame';
import { useApp } from '@/store/AppStore';
import { colors, shadows } from '@/theme';

/** 7. Map / Navigate */
export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentSpot, spots } = useApp();
  const spot = currentSpot ?? spots[0];
  const { setLight } = useWebStatusBar();

  useFocusEffect(
    React.useCallback(() => {
      setLight(false);
    }, [setLight]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBase }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        <MapCanvas variant="navigate" style={StyleSheet.absoluteFill}>
          {(project) => {
            const { left, top } = project(ROUTE_POINTS.navigate.destination.x, ROUTE_POINTS.navigate.destination.y);
            // Destination marker: car badge on a short stem whose tip touches the route start.
            return (
              <View style={[styles.marker, { left: left - MARKER / 2, top: top - MARKER - STEM }]}>
                <CarBadge size={MARKER} />
                <View style={styles.markerStem} />
              </View>
            );
          }}
        </MapCanvas>

        {/* Floating right controls */}
        <View style={[styles.controls, { top: insets.top + 8 }]}>
          <IconButton size={38} bg="#fff" style={styles.fab} onPress={() => {}}>
            <Feather name="info" size={17} color={colors.primary} />
          </IconButton>
          <IconButton size={38} bg="#fff" style={[styles.fab, { marginTop: 10 }]} onPress={() => {}}>
            <MaterialIcons name="navigation" size={18} color={colors.primary} />
          </IconButton>
        </View>

        {/* Bottom sheet */}
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Txt weight="semibold" size={13}>
              5 min walk · 0.3 miles
            </Txt>
            <MaterialIcons name="directions" size={20} color={colors.primary} />
          </View>
          <Card style={styles.addressCard}>
            <Ionicons name="location-outline" size={18} color={colors.text} style={{ marginRight: 8 }} />
            <View>
              <Txt weight="semibold" size={13}>
                {spot?.addressLine1 ?? '123 Main Street'}
              </Txt>
              <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }}>
                {spot?.addressLine2 ?? 'San Francisco, CA 94105'}
              </Txt>
            </View>
          </Card>
          <Button
            title="Start Directions"
            icon={<MaterialIcons name="directions-walk" size={18} color="#fff" />}
            onPress={() => router.push({ pathname: '/directions', params: { id: spot?.id } })}
          />
        </View>
      </View>
      <TabBar active="map" />
    </View>
  );
}

const MARKER = 48;
const STEM = 12;

const styles = StyleSheet.create({
  marker: {
    position: 'absolute',
    alignItems: 'center',
  },
  markerStem: {
    width: 4,
    height: STEM + 2,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    marginTop: -2,
  },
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
