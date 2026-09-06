import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { AppProvider, useApp } from '@/store/AppStore';
import { PhoneFrame } from '@/components/PhoneFrame';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  initialRouteName: 'index',
};

/**
 * Keeps the native splash screen up until persisted state has been read, so a returning
 * user never sees the Welcome screen flash before being redirected to Home.
 */
function Gate({ children }: { children: React.ReactNode }) {
  const { hydrated } = useApp();
  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);
  if (!hydrated) return null;
  return <>{children}</>;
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
      <AppProvider>
        <Gate>
          <PhoneFrame>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: Platform.OS === 'web' ? 'none' : 'slide_from_right',
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="sign-in" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="spot/[id]" />
              <Stack.Screen name="spot/[id]/edit" />
              <Stack.Screen name="directions" />
              <Stack.Screen name="settings" />
              <Stack.Screen name="success" options={{ animation: Platform.OS === 'web' ? 'none' : 'fade' }} />
              <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: Platform.OS === 'web' ? 'none' : 'slide_from_bottom' }} />
            </Stack>
          </PhoneFrame>
        </Gate>
      </AppProvider>
    </GestureHandlerRootView>
  );
}
