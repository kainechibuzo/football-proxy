import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { useApp } from '@/store/AppStore';
import { Button, Txt } from '@/components/ui';
import { CarIllustration, FindrLogoMark, PinGlyph, Skyline } from '@/icons/Brand';
import { colors } from '@/theme';

/** 1. Onboarding / Welcome */
export default function WelcomeScreen() {
  const router = useRouter();
  const { completeOnboarding, hasOnboarded } = useApp();

  // Returning users skip Welcome/Onboarding entirely (the flag is persisted in AsyncStorage
  // and cleared by Sign out).
  if (hasOnboarded) return <Redirect href="/(tabs)/home" />;

  return (
    <Screen scroll={false}>
      <View style={styles.top}>
        <FindrLogoMark size={92} />
        <Txt weight="bold" size={40} color={colors.primary} style={styles.brand} lineHeight={46}>
          Findr
        </Txt>
        <Txt weight="semibold" size={14} center style={{ marginTop: 6 }}>
          Never lose your car again.
        </Txt>
        <Txt size={12} color={colors.textSecondary} center style={{ marginTop: 6 }} lineHeight={18}>
          Save your parking spot and{'\n'}find it with ease.
        </Txt>
      </View>

      <View style={styles.hero}>
        <View style={styles.skyline}>
          <Skyline width={360} />
        </View>
        <View style={styles.pin}>
          <PinGlyph size={26} />
        </View>
        <CarIllustration width={230} />
      </View>

      <View style={styles.bottom}>
        <Button title="Get Started" onPress={() => router.push('/sign-in')} />
        <Button
          title="Explore the App"
          variant="ghost"
          size="md"
          onPress={() => {
            completeOnboarding();
            router.replace('/(tabs)/home');
          }}
          textStyle={{ fontSize: 13 }}
          style={{ marginTop: 6 }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    alignItems: 'center',
    paddingTop: 44,
  },
  brand: {
    marginTop: 6,
    letterSpacing: -0.5,
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 12,
  },
  skyline: {
    position: 'absolute',
    bottom: 40,
    left: -30,
    right: -30,
    alignItems: 'center',
    opacity: 0.9,
  },
  pin: {
    marginBottom: 6,
  },
  bottom: {
    paddingBottom: 8,
  },
});
