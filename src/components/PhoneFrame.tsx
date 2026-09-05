import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  initialWindowMetrics,
} from 'react-native-safe-area-context';
import { colors, fonts } from '@/theme';
import { Txt } from './ui';

const PHONE_W = 390;
const PHONE_H = 844;
const STATUS_H = 44;
const HOME_INDICATOR_H = 20;

type StatusCtx = { setLight: (light: boolean) => void };
const StatusBarCtx = createContext<StatusCtx>({ setLight: () => {} });

/** Screens call this to flip the (web) status bar between dark and light glyphs. */
export function useWebStatusBar() {
  return useContext(StatusBarCtx);
}

/**
 * On web, wrap the app in a phone-sized frame with an iOS-style status bar
 * (9:41 + signal/wifi/battery) so the preview matches the design sheet.
 * On native, this is a passthrough that only sets up the SafeAreaProvider.
 */
export function PhoneFrame({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const [light, setLightState] = useState(false);
  const setLight = useCallback((v: boolean) => setLightState(v), []);
  const ctx = useMemo(() => ({ setLight }), [setLight]);

  if (Platform.OS !== 'web') {
    return (
      <StatusBarCtx.Provider value={ctx}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>{children}</SafeAreaProvider>
      </StatusBarCtx.Provider>
    );
  }

  // On narrow windows (an actual phone browser), fill the viewport instead of framing
  // and let the real browser chrome provide the status bar.
  const framed = width >= PHONE_W + 40 && height >= 600;
  const frameH = framed ? Math.min(PHONE_H, height - 40) : height;
  const frameW = framed ? PHONE_W : width;

  const frame = { x: 0, y: 0, width: frameW, height: frameH };
  const insets = { top: framed ? STATUS_H : 12, left: 0, right: 0, bottom: framed ? HOME_INDICATOR_H : 0 };

  return (
    <StatusBarCtx.Provider value={ctx}>
      <View style={[styles.backdrop, !framed && { padding: 0, backgroundColor: '#fff' }]}>
        <View style={[styles.phone, { width: frameW, height: frameH }, !framed && styles.phoneUnframed]}>
          {/*
            The web SafeAreaProvider immediately replaces initialMetrics with the browser's
            env(safe-area-inset-*) values (all 0), so we feed the contexts directly.
          */}
          <SafeAreaFrameContext.Provider value={frame}>
            <SafeAreaInsetsContext.Provider value={insets}>
              <View style={StyleSheet.absoluteFill}>{children}</View>
            </SafeAreaInsetsContext.Provider>
          </SafeAreaFrameContext.Provider>
          {framed ? <StatusBarOverlay light={light} /> : null}
          {framed ? <HomeIndicator light={light} /> : null}
        </View>
      </View>
    </StatusBarCtx.Provider>
  );
}

function StatusBarOverlay({ light }: { light: boolean }) {
  const tint = light ? '#fff' : colors.text;
  return (
    <View pointerEvents="none" style={styles.statusBar}>
      <Txt weight="semibold" size={14} color={tint} style={styles.clock}>
        9:41
      </Txt>
      <View style={styles.statusIcons}>
        <Ionicons name="cellular" size={14} color={tint} />
        <Ionicons name="wifi" size={15} color={tint} />
        <Ionicons name="battery-full" size={20} color={tint} />
      </View>
    </View>
  );
}

function HomeIndicator({ light }: { light: boolean }) {
  return (
    <View pointerEvents="none" style={styles.homeIndicatorWrap}>
      <View style={[styles.homeIndicator, light && { backgroundColor: '#fff' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#E9EEF5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  phone: {
    backgroundColor: '#fff',
    borderRadius: 36,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#D6DEE8',
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 20 },
  },
  phoneUnframed: { borderRadius: 0, borderWidth: 0 },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: STATUS_H,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  clock: { fontFamily: fonts.semibold },
  statusIcons: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  homeIndicatorWrap: {
    position: 'absolute',
    bottom: 6,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  homeIndicator: { width: 120, height: 4, borderRadius: 2, backgroundColor: colors.text, opacity: 0.85 },
});
