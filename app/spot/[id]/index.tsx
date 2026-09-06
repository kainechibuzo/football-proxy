import React from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path, Rect } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';
import { Screen } from '@/components/Screen';
import { PremiumSpotTools } from '@/components/PremiumSpotTools';
import { Button, IconButton, Txt } from '@/components/ui';
import { CarBadge } from '@/icons/Brand';
import { savedLabelForSpot } from '@/lib/spotTime';
import { coordinateLabel } from '@/lib/geocode';
import { useApp } from '@/store/AppStore';
import { colors } from '@/theme';

/** Orange stylised map pattern for the header. */
function OrangeMap() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 180" preserveAspectRatio="xMidYMid slice">
      <Rect width={390} height={180} fill={colors.accent} />
      <G fill="#F58B3B" opacity={0.9}>
        <Rect x={-10} y={-10} width={90} height={60} rx={6} />
        <Rect x={100} y={-10} width={120} height={50} rx={6} />
        <Rect x={240} y={-10} width={80} height={60} rx={6} />
        <Rect x={340} y={-10} width={70} height={90} rx={6} />
        <Rect x={-10} y={70} width={90} height={60} rx={6} />
        <Rect x={100} y={60} width={50} height={70} rx={6} />
        <Rect x={170} y={60} width={50} height={70} rx={6} />
        <Rect x={240} y={70} width={80} height={60} rx={6} />
        <Rect x={-10} y={150} width={140} height={60} rx={6} />
        <Rect x={170} y={150} width={150} height={60} rx={6} />
        <Rect x={340} y={100} width={70} height={100} rx={6} />
      </G>
      <G stroke="#FFB073" strokeWidth={7} strokeLinecap="round" opacity={0.8}>
        <Path d="M0 60H390M0 140H390M90 0V180M160 0V180M230 0V180M330 0V180" />
      </G>
    </Svg>
  );
}

/** 5. Spot Details */
export default function SpotDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spots, currentSpot, deleteSpot } = useApp();
  const spot = spots.find((s) => s.id === id) ?? currentSpot ?? spots[0];

  if (!spot) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Txt color={colors.textSecondary}>This spot no longer exists.</Txt>
          <Button title="Back to Home" variant="ghost" onPress={() => router.replace('/(tabs)/home')} />
        </View>
      </Screen>
    );
  }

  const isCurrent = currentSpot?.id === spot.id;
  const savedLabel = savedLabelForSpot(spot);
  const coords = coordinateLabel(spot);

  const copyAddress = async () => {
    const parts = [spot.addressLine1, spot.addressLine2, spot.country].filter(Boolean).join(', ');
    await Clipboard.setStringAsync(spot.approximateAddress ? coords : `${parts} (${coords})`);
  };

  const confirmDelete = () => {
    const del = () => {
      deleteSpot(spot.id);
      router.replace('/(tabs)/home');
    };
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm('Delete this spot? This cannot be undone.')) del();
      return;
    }
    Alert.alert('Delete Spot', 'Delete this spot? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: del },
    ]);
  };

  return (
    <Screen padded={false} lightStatusBar noTopInset>
      {/* Orange header */}
      <View style={styles.header}>
        <View style={StyleSheet.absoluteFill}>
          <OrangeMap />
        </View>
        <View style={[styles.headerBar, { paddingTop: insets.top + 6 }]}>
          <IconButton onPress={() => router.back()} style={{ marginLeft: -8 }}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </IconButton>
          <IconButton onPress={() => router.push({ pathname: '/spot/[id]/edit', params: { id: spot.id } })} style={{ marginRight: -8 }}>
            <Feather name="more-horizontal" size={22} color="#fff" />
          </IconButton>
        </View>
        <View style={styles.badge}>
          <View style={styles.badgeRing}>
            <CarBadge size={52} />
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <View>
            <Txt weight="bold" size={17}>
              {isCurrent ? 'My Current Spot' : spot.name}
            </Txt>
            <Txt size={11} color={colors.textSecondary} style={{ marginTop: 3 }}>
              {savedLabel}
            </Txt>
          </View>
          <IconButton onPress={() => router.push({ pathname: '/spot/[id]/edit', params: { id: spot.id } })} style={{ marginRight: -8 }}>
            <Feather name="edit-2" size={16} color={colors.primary} />
          </IconButton>
        </View>

        <View style={{ marginTop: 22 }}>
          <Txt weight="semibold" size={12} style={{ marginBottom: 6 }}>
            Location
          </Txt>
          <View style={styles.locationRow}>
            <View style={{ flex: 1 }}>
              <Txt size={12} color={colors.textSecondary} lineHeight={18}>
                {[spot.addressLine1, spot.addressLine2, spot.country].filter(Boolean).join('\n')}
              </Txt>
              <Txt size={10} color={colors.textMuted} style={{ marginTop: 4 }}>
                {coords}
                {spot.accuracy != null ? ` · ±${Math.round(spot.accuracy)} m` : ''}
              </Txt>
            </View>
            <IconButton onPress={copyAddress} accessibilityLabel="Copy address">
              <Feather name="copy" size={17} color={colors.textSecondary} />
            </IconButton>
          </View>
        </View>

        <View style={{ marginTop: 18 }}>
          <Txt weight="semibold" size={12} style={{ marginBottom: 6 }}>
            Notes
          </Txt>
          <Txt size={12} color={spot.notes ? colors.textSecondary : colors.textMuted} lineHeight={18}>
            {spot.notes || 'No notes yet — tap the pencil to add level, row or pillar.'}
          </Txt>
        </View>

        <PremiumSpotTools spot={spot} />

        <View style={{ height: 26 }} />
        <Button title="Get Directions" onPress={() => router.push({ pathname: '/directions', params: { id: spot.id } })} />
        <Button
          title="Delete Spot"
          variant="danger-outline"
          icon={<Feather name="trash-2" size={15} color={colors.danger} />}
          onPress={confirmDelete}
          style={{ marginTop: 12 }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 176,
    backgroundColor: colors.accent,
    overflow: 'visible',
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  badge: {
    position: 'absolute',
    bottom: -30,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  badgeRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
});
