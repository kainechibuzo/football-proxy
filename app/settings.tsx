import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { Card, Header, Row, Toggle, Txt } from '@/components/ui';
import { distanceUnits, mapTypes } from '@/data/mock';
import { useApp } from '@/store/AppStore';
import { useAuth } from '@/store/AuthStore';
import { colors } from '@/theme';

const reminderLeads = [5, 10, 15, 30];
const nextLead = (current: number) => reminderLeads[(reminderLeads.indexOf(current) + 1) % reminderLeads.length];

function cycle<T extends readonly string[]>(list: T, current: T[number]): T[number] {
  const i = list.indexOf(current);
  return list[(i + 1) % list.length];
}

/** 11. Settings */
export default function SettingsScreen() {
  const router = useRouter();
  const { settings, setSettings, resetLocal } = useApp();
  const { signOut, identity, premiumSource, trialDaysLeft } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const onSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    // AuthStore wipes AsyncStorage + ends the Supabase/RevenueCat sessions; AppStore forgets
    // its in-memory copy. The root route guards then drop us back on Welcome.
    resetLocal();
    await signOut();
  };

  const planLabel = premiumSource === 'subscription' ? 'Findr Pro' : premiumSource === 'trial' ? `Trial · ${trialDaysLeft}d left` : 'Free';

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
        <Row label="Auto Detect Location" right={<Toggle value={settings.autoDetectLocation} onValueChange={(v) => setSettings({ autoDetectLocation: v })} />} />
        <Row
          label="Meter Reminder"
          value={`${settings.reminderLeadMinutes} min before`}
          onPress={() => setSettings({ reminderLeadMinutes: nextLead(settings.reminderLeadMinutes) })}
          last
        />
      </Card>

      <Txt weight="semibold" size={12} style={styles.section}>
        Account
      </Txt>
      <Card padded={false}>
        <Row label="Signed in as" value={identity || '—'} />
        <Row label="Plan" value={planLabel} onPress={premiumSource === 'subscription' ? undefined : () => router.push('/paywall')} />
        <Row label={signingOut ? 'Signing out…' : 'Sign out'} danger onPress={onSignOut} right={null} last />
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
