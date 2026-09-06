import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button, Header, Input, Label, Txt } from '@/components/ui';
import { referralSources, type ReferralSourceId } from '@/data/mock';
import { useApp } from '@/store/AppStore';
import { colors, radii } from '@/theme';

function SourceIcon({ id, active }: { id: ReferralSourceId; active: boolean }) {
  const color = active ? '#fff' : colors.text;
  switch (id) {
    case 'app-store':
      return <Ionicons name="logo-apple" size={16} color={color} />;
    case 'friend':
      return <Feather name="user" size={15} color={color} />;
    case 'social':
      return <Feather name="hash" size={15} color={color} />;
    default:
      return <Feather name="more-horizontal" size={16} color={color} />;
  }
}

/** 3. Quick Onboarding */
export default function OnboardingScreen() {
  const router = useRouter();
  const { onboarding, setOnboarding, setUserName, completeOnboarding } = useApp();
  const [firstName, setFirstName] = useState(onboarding.firstName);
  const [source, setSource] = useState<ReferralSourceId>((onboarding.source as ReferralSourceId) ?? 'app-store');

  const onNext = () => {
    setOnboarding({ firstName, source });
    setUserName(firstName.trim());
    completeOnboarding();
    router.replace('/(tabs)/home');
  };

  return (
    <Screen>
      <Header onBack={() => router.back()} style={{ marginHorizontal: -16 }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ marginTop: 10 }}>
          <Txt weight="bold" size={20}>
            Let’s get to know you
          </Txt>
          <Txt size={12} color={colors.textSecondary} style={{ marginTop: 6 }} lineHeight={18}>
            This helps us personalize{'\n'}your experience.
          </Txt>
        </View>

        <Label style={{ marginTop: 26 }}>What’s your name?</Label>
        <Input placeholder="First Name" value={firstName} onChangeText={setFirstName} autoCapitalize="words" autoComplete="given-name" />

        <Label style={{ marginTop: 22 }}>How did you hear about us?</Label>
        <View style={{ gap: 10 }}>
          {referralSources.map((opt) => {
            const active = opt.id === source;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setSource(opt.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && { opacity: 0.9 }]}
              >
                <View style={styles.optionIcon}>
                  <SourceIcon id={opt.id} active={active} />
                </View>
                <Txt size={13} weight={active ? 'semibold' : 'medium'} color={active ? '#fff' : colors.text}>
                  {opt.label}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flex: 1 }} />
        <Button title="Next" onPress={onNext} style={{ marginBottom: 8 }} />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: {
    height: 42,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  optionActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  optionIcon: { width: 26, alignItems: 'flex-start' },
});
