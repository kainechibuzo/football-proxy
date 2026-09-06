import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { Card, Header, Row, Toggle, Txt } from '@/components/ui';
import { distanceUnits, mapTypes } from '@/data/mock';
import { useApp } from '@/store/AppStore';
import { colors } from '@/theme';

function cycle<T extends readonly string[]>(list: T, current: T[number]): T[number] {
  const i = list.indexOf(current);
  return list[(i + 1) % list.length];
}

/** 11. Settings */
export default function SettingsScreen() {
  const router = useRouter();
  const { settings, setSettings, signOut } = useApp();

  const onSignOut = async () => {
    await signOut();
    router.dismissAll?.();
    router.replace('/');
  };

  return (
    <Screen>
      <Header title="Settings" onBack={() => router.back()} style={{ marginHorizontal: -16 }} />

      <Txt weight="semibold" size={12} style={styles.section}>
        Preferences
      </Txt>
      <Card padded={false}>
        <Row label="Distance Unit" value={settings.distanceUnit} onPress={() => setSettings({ distanceUnit: cycle(distanceUnits, settings.distanceUnit) })} />
        <Row label="Default Map Type" value={settings.mapType} onPress={() => setSettings({ mapType: cycle(mapTypes, settings.mapType) })} />
        <Row label="Save Favorites" right={<Toggle value={settings.saveFavorites} onValueChange={(v) => setSettings({ saveFavorites: v })} />} />
        <Row
          label="Auto Detect Location"
          right={<Toggle value={settings.autoDetectLocation} onValueChange={(v) => setSettings({ autoDetectLocation: v })} />}
          last
        />
      </Card>

      <Txt weight="semibold" size={12} style={styles.section}>
        Account
      </Txt>
      <Card padded={false}>
        <Row label="Change Password" onPress={() => {}} />
        <Row label="Sign out" danger onPress={onSignOut} right={null} last />
      </Card>

      <View style={{ flex: 1 }} />
      <Txt size={11} color={colors.textMuted} center style={{ paddingVertical: 16 }}>
        Version 1.0.0
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 14, marginBottom: 8 },
});
