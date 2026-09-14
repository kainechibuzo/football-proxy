import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/Screen';
import { TabBar } from '@/components/TabBar';
import { Card, Divider, Row, Txt } from '@/components/ui';
import { useApp } from '@/store/AppStore';
import { useAuth } from '@/store/AuthStore';
import { colors } from '@/theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const defaultAvatar = require('../../assets/images/avatar.png');

/** 10. Profile */
export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { stats } = useApp();
  const { displayName, identity, avatarUrl, isPremium, premiumSource, trialDaysLeft } = useAuth();
  const isPro = isPremium;
  const fullName = [displayName.firstName, displayName.lastName].filter(Boolean).join(' ') || 'Findr user';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen withTabBar padded={false} lightStatusBar noTopInset>
        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <View style={styles.avatarRing}>
            <Image source={avatarUrl ? { uri: avatarUrl } : defaultAvatar} style={styles.avatar} accessibilityLabel={fullName} />
          </View>
          <Txt weight="bold" size={16} color="#fff" style={{ marginTop: 10 }}>
            {fullName}
          </Txt>
          <Txt size={11} color="rgba(255,255,255,0.85)" style={{ marginTop: 3 }}>
            {identity}
          </Txt>
          {isPro ? (
            <View style={styles.proBadge}>
              <Ionicons name="sparkles" size={11} color={colors.primary} />
              <Txt size={10} weight="bold" color={colors.primary} style={{ marginLeft: 4 }}>
                {premiumSource === 'trial' ? `PRO TRIAL · ${trialDaysLeft}D LEFT` : 'PRO'}
              </Txt>
            </View>
          ) : null}
        </View>

        <View style={styles.stats}>
          <Stat value={stats.spotsSaved} label="Spots Saved" />
          <Stat value={stats.favorites} label="Favorites" />
          <Stat value={stats.trips} label="Trips" />
        </View>
        <Divider style={{ marginHorizontal: 20 }} />

        <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
          <Row icon={<Feather name="user" size={16} color={colors.text} />} label="Personal Information" onPress={() => {}} />
          <Row icon={<Ionicons name="notifications-outline" size={17} color={colors.text} />} label="Notifications" onPress={() => {}} />
          <Row icon={<Feather name="shield" size={16} color={colors.text} />} label="Privacy & Security" onPress={() => router.push('/settings')} />
          <Row icon={<Feather name="help-circle" size={16} color={colors.text} />} label="Help & Support" onPress={() => {}} />
          <Row icon={<Feather name="info" size={16} color={colors.text} />} label="About Findr" onPress={() => {}} last />
        </View>

        {!isPro ? (
          <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
            <Pressable onPress={() => router.push('/paywall')} style={({ pressed }) => [pressed && { opacity: 0.9 }]} accessibilityRole="button">
              <Card style={styles.upgrade}>
                <View style={styles.upgradeIcon}>
                  <Ionicons name="sparkles" size={16} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt weight="semibold" size={13}>
                    Upgrade to Findr Pro
                  </Txt>
                  <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }}>
                    Unlimited history, photo notes & more
                  </Txt>
                </View>
                <Feather name="chevron-right" size={16} color={colors.textMuted} />
              </Card>
            </Pressable>
          </View>
        ) : null}
        <View style={{ height: 20 }} />
      </Screen>
      <TabBar active="profile" />
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Txt weight="bold" size={16}>
        {value}
      </Txt>
      <Txt size={10} color={colors.textSecondary} style={{ marginTop: 2 }}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    paddingBottom: 22,
  },
  avatarRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: '#fff',
    overflow: 'hidden',
    backgroundColor: colors.primaryLight,
  },
  avatar: { width: '100%', height: '100%' },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginTop: 8,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  stat: { alignItems: 'center', minWidth: 80 },
  upgrade: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#FFF8F2',
    borderColor: '#FBD9BD',
  },
  upgradeIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
});
