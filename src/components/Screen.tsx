import React from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { colors, layout } from '@/theme';
import { useWebStatusBar } from './PhoneFrame';

type Props = {
  children: React.ReactNode;
  /** Scrollable content (default true). */
  scroll?: boolean;
  /** Background color of the whole screen */
  bg?: string;
  /** Horizontal padding for content (default 20). */
  padded?: boolean;
  /** Set when the screen renders its own bottom tab bar */
  withTabBar?: boolean;
  /** Extra styles for the inner content container */
  contentStyle?: StyleProp<ViewStyle>;
  /** Light status bar (for dark/colored headers) */
  lightStatusBar?: boolean;
  /** Skip applying the top inset (for screens with colored headers / full-bleed maps) */
  noTopInset?: boolean;
};

/**
 * Root container for every screen. Handles safe area + status bar tint.
 */
export function Screen({
  children,
  scroll = true,
  bg = colors.background,
  padded = true,
  withTabBar,
  contentStyle,
  lightStatusBar = false,
  noTopInset,
}: Props) {
  const insets = useSafeAreaInsets();
  const { setLight } = useWebStatusBar();

  useFocusEffect(
    React.useCallback(() => {
      setLight(lightStatusBar);
    }, [lightStatusBar, setLight]),
  );

  const paddingTop = noTopInset ? 0 : insets.top;
  const paddingBottom = withTabBar ? 0 : Math.max(insets.bottom, 16);

  const inner = (
    <View style={[styles.content, padded && { paddingHorizontal: layout.screenPadding }, { paddingBottom }, contentStyle]}>
      {children}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      <StatusBar style={lightStatusBar ? 'light' : 'dark'} />
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1, paddingTop }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {inner}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop }}>{inner}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
  },
  content: {
    flex: 1,
  },
});
