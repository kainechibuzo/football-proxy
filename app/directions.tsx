import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons, MaterialIcons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MapCanvas, ROUTE_POINTS } from '@/components/MapCanvas';
import { useWebStatusBar } from '@/components/PhoneFrame';
import { Button, IconButton, Txt } from '@/components/ui';
import { PinGlyph } from '@/icons/Brand';
import { useApp } from '@/store/AppStore';
import { colors, shadows } from '@/theme';

/** 8. Directions */
export default function DirectionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { spots, currentSpot } = useApp();
  const spot = spots.find((s) => s.id === id) ?? currentSpot ?? spots[0];
  const { setLight } = useWebStatusBar();

  useFocusEffect(
    React.useCallback(() => {
      setLight(true);
    }, [setLight]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBase }}>
      <StatusBar style="light" />

      {/* Blue header */}
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <View style={styles.routeRow}>
          <IconButton onPress={() => router.back()} style={{ marginLeft: -8, marginRight: 2 }}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </IconButton>
          <View style={{ flex: 1 }}>
            <View style={styles.field}>
              <View style={styles.dot} />
              <View>
                <Txt size={11} weight="semibold" color="#fff">
                  Your Location
                </Txt>
                <Txt size={10} color="rgba(255,255,255,0.8)">
                  Current Location
                </Txt>
              </View>
            </View>
            <View style={[styles.field, { marginTop: 8 }]}>
              <Ionicons name="location-sharp" size={13} color="#fff" style={{ width: 16 }} />
              <View>
                <Txt size={11} weight="semibold" color="#fff">
                  {spot?.addressLine1 ?? '123 Main Street'}
                </Txt>
                <Txt size={10} color="rgba(255,255,255,0.8)">
                  {spot?.addressLine2 ?? 'San Francisco, CA 94105'}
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
              5 min
            </Txt>
          </View>
          <View style={styles.stat}>
            <Ionicons name="car" size={14} color="#fff" />
            <Txt size={11} weight="semibold" color="#fff" style={{ marginLeft: 4 }}>
              2 min
            </Txt>
          </View>
          <View style={styles.stat}>
            <Ionicons name="bicycle" size={15} color="#fff" />
            <Txt size={11} weight="semibold" color="#fff" style={{ marginLeft: 4 }}>
              10 min
            </Txt>
          </View>
        </View>
      </View>

      {/* Map */}
      <View style={{ flex: 1 }}>
        <MapCanvas variant="directions" style={StyleSheet.absoluteFill}>
          {(project) => {
            const { left, top } = project(ROUTE_POINTS.directions.destination.x, ROUTE_POINTS.directions.destination.y);
            // Pin glyph is 26 x 34; its tip is bottom-centre.
            return (
              <View style={[styles.destPin, { left: left - 13, top: top - 34 }]}>
                <PinGlyph size={26} />
              </View>
            );
          }}
        </MapCanvas>

        {/* Bottom card */}
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <Txt weight="bold" size={15}>
              5 min{' '}
            </Txt>
            <Txt size={13} color={colors.textSecondary}>
              (0.3 miles)
            </Txt>
          </View>
          <Txt size={12} color={colors.textSecondary} style={{ marginTop: 2, marginBottom: 14 }}>
            via Main Street
          </Txt>
          <Button
            title="Start"
            icon={<MaterialIcons name="directions-walk" size={18} color="#fff" />}
            onPress={() => router.replace('/(tabs)/map')}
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
  destPin: {
    position: 'absolute',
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
    ...shadows.float,
  },
});
