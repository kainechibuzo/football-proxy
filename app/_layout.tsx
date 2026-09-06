import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { AppProvider, useApp } from '@/store/AppStore';
import { AuthProvider, useAuth } from '@/store/AuthStore';
import { PhoneFrame } from '@/components/PhoneFrame';
import { installNotificationHandler, onReminderTapped } from '@/lib/notifications';
import { Button, Txt } from '@/components/ui';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
installNotificationHandler();

export const unstable_settings = {
  initialRouteName: 'index',
};

/**
 * Route protection.
 *
 *   signed out            → only Welcome / Sign-in / Verify are reachable
 *   signed in, no profile → only Onboarding is reachable
 *   onboarded             → the app (tabs, spot, paywall, …)
 *
 * `Stack.Protected` removes guarded screens from the navigator; when the current screen becomes
 * unavailable Expo Router redirects to the first available one, so sign-in / sign-out / finishing
 * onboarding all "just navigate" without imperative router calls sprinkled around the app.
 */
/** Full-screen interstitial used while the account state is unknown or unreachable. */
function Blocking({
  spinner,
  title,
  body,
  primary,
  secondary,
}: {
  spinner?: boolean;
  title?: string;
  body?: string;
  primary?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
}) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.background }}>
      {spinner ? <ActivityIndicator color={colors.primary} /> : null}
      {title ? (
        <Txt weight="bold" size={18} center>
          {title}
        </Txt>
      ) : null}
      {body ? (
        <Txt size={13} color={colors.textSecondary} center style={{ marginTop: 8 }}>
          {body}
        </Txt>
      ) : null}
      {primary ? <Button title={primary.label} onPress={primary.onPress} style={{ marginTop: 22, alignSelf: 'stretch' }} /> : null}
      {secondary ? <Button title={secondary.label} variant="ghost" size="md" onPress={secondary.onPress} style={{ marginTop: 8 }} /> : null}
    </View>
  );
}

function RootStack() {
  const { ready, session, hasOnboarded, profileStatus, retryProfile, signOut } = useAuth();
  const { hydrated } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (ready && hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [ready, hydrated]);

  // Tapping a meter reminder opens the spot.
  useEffect(() => onReminderTapped((spotId) => router.push({ pathname: '/spot/[id]', params: { id: spotId } })), [router]);

  if (!ready || !hydrated) return null;

  const signedIn = !!session;

  // Signed in but we don't yet know whether this account has onboarded: don't guess.
  if (signedIn && (profileStatus === 'idle' || profileStatus === 'loading')) return <Blocking spinner />;
  if (signedIn && profileStatus === 'error') {
    return (
      <Blocking
        title="Can’t reach Findr"
        body="Check your connection and try again."
        primary={{ label: 'Try again', onPress: () => void retryProfile() }}
        secondary={{ label: 'Sign out', onPress: () => void signOut() }}
      />
    );
  }

  const inApp = signedIn && hasOnboarded;
  const needsOnboarding = signedIn && !hasOnboarded;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="index" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="verify" />
        <Stack.Screen name="auth/callback" />
      </Stack.Protected>

      <Stack.Protected guard={needsOnboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      <Stack.Protected guard={inApp}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="spot/[id]" />
        <Stack.Screen name="spot/[id]/edit" />
        <Stack.Screen name="directions" />
        <Stack.Screen name="find-parking" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="success" options={{ animation: Platform.OS === 'web' ? 'none' : 'fade' }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: Platform.OS === 'web' ? 'none' : 'slide_from_bottom' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <AppProvider>
          <PhoneFrame>
            <RootStack />
          </PhoneFrame>
        </AppProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
