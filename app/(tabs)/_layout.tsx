import React from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { colors } from '@/theme';

/**
 * Tab screens are rendered as a plain stack with a custom bottom TabBar in each
 * screen, so the bar matches the reference exactly (Home / History / Map / Profile).
 */
export default function TabsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: Platform.OS === 'web' ? 'none' : 'fade',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="home" />
      <Stack.Screen name="history" />
      <Stack.Screen name="map" />
      <Stack.Screen name="profile" />
    </Stack>
  );
}
