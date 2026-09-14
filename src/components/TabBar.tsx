import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { colors, fonts, layout } from '@/theme';
import { Txt } from './ui';

export type TabKey = 'home' | 'history' | 'map' | 'profile';

const tabs: { key: TabKey; label: string; href: Href; icon: (active: boolean) => React.ReactNode }[] = [
  {
    key: 'home',
    label: 'Home',
    href: '/(tabs)/home',
    icon: (a) => <Ionicons name={a ? 'home' : 'home-outline'} size={22} color={a ? colors.primary : colors.textSecondary} />,
  },
  {
    key: 'history',
    label: 'History',
    href: '/(tabs)/history',
    icon: (a) => <Ionicons name="time-outline" size={22} color={a ? colors.primary : colors.textSecondary} />,
  },
  {
    key: 'map',
    label: 'Map',
    href: '/(tabs)/map',
    icon: (a) => <Feather name="map" size={20} color={a ? colors.primary : colors.textSecondary} />,
  },
  {
    key: 'profile',
    label: 'Profile',
    href: '/(tabs)/profile',
    icon: (a) => <Ionicons name={a ? 'person' : 'person-outline'} size={21} color={a ? colors.primary : colors.textSecondary} />,
  },
];

export function TabBar({ active }: { active: TabKey }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8), height: layout.tabBarHeight + Math.max(insets.bottom, 8) }]}>
      {tabs.map((t) => {
        const isActive = t.key === active;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (!isActive) router.replace(t.href);
            }}
            style={styles.tab}
          >
            {t.icon(isActive)}
            <Txt size={10} weight={isActive ? 'semibold' : 'medium'} color={isActive ? colors.primary : colors.textSecondary} style={styles.label}>
              {t.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontFamily: fonts.medium },
});
