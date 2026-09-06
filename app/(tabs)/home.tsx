import React, { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { Card, IconButton, Txt } from '@/components/ui';
import { MarkSpotGlyph } from '@/icons/Brand';
import { LocationError, describeLocationError } from '@/lib/location';
import { useApp } from '@/store/AppStore';
import { useAuth } from '@/store/AuthStore';
import { colors, shadows } from '@/theme';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function showLocationError(err: unknown) {
  const { title, message } = describeLocationError(err);
  const openSettings = err instanceof LocationError && err.code === 'permission-denied' && !err.canAskAgain && Platform.OS !== 'web';
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(
    title,
    message,
    openSettings
      ? [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ]
      : [{ text: 'OK' }],
  );
}

/** 4. Home / Main */
export default function HomeScreen() {
  const router = useRouter();
  const { markCurrentSpot } = useApp();
  const { displayName } = useAuth();
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const onMark = async () => {
    if (saving) return;
    setSaving(true);
    setStatus('Getting your location…');
    try {
      const spot = await markCurrentSpot();
      setStatus(null);
      router.push({ pathname: '/success', params: { id: spot.id } });
    } catch (err) {
      setStatus(null);
      showLocationError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen withTabBar scroll={false}>
        <View style={styles.topBar}>
          <Txt weight="semibold" size={16}>
            {greeting()}
            {displayName.firstName ? `, ${displayName.firstName}` : ''}
          </Txt>
          <IconButton onPress={() => {}} style={{ marginRight: -8 }}>
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
          </IconButton>
        </View>

        <View style={styles.center}>
          <View style={styles.ring}>
            <Pressable
              onPress={onMark}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel="Mark My Spot"
              accessibilityState={{ busy: saving }}
              style={({ pressed }) => [styles.markBtn, pressed && !saving && { transform: [{ scale: 0.98 }] }]}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="large" />
              ) : (
                <MarkSpotGlyph size={64} />
              )}
              <Txt weight="bold" size={19} color="#fff" center style={{ marginTop: 4 }}>
                {saving ? 'Saving…' : 'Mark My Spot'}
              </Txt>
              <Txt size={11} color="rgba(255,255,255,0.92)" center style={{ marginTop: 6 }} lineHeight={15}>
                {saving ? (status ?? 'One moment') : 'Tap to save your\ncurrent location'}
              </Txt>
            </Pressable>
          </View>
        </View>

        <Pressable onPress={() => router.replace('/(tabs)/history')} style={({ pressed }) => [pressed && { opacity: 0.9 }]}>
          <Card style={styles.historyCard}>
            <View style={styles.historyIcon}>
              <Ionicons name="time-outline" size={20} color={colors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="semibold" size={13}>
                View Spot History
              </Txt>
              <Txt size={11} color={colors.textSecondary} style={{ marginTop: 3 }}>
                See all your saved locations
              </Txt>
            </View>
          </Card>
        </Pressable>
        <View style={{ height: 16 }} />
      </Screen>
      <TabBar active="home" />
    </View>
  );
}

const RING = 232;
const BTN = 196;

const styles = StyleSheet.create({
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markBtn: {
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.float,
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  historyIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
});
