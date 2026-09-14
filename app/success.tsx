import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button, Card, Txt } from '@/components/ui';
import { savedLabelForSpot } from '@/lib/spotTime';
import { useApp } from '@/store/AppStore';
import { colors } from '@/theme';

const CONFETTI_COLORS = ['#F97316', '#3B82F6', '#22C55E', '#EF4444', '#EAB308', '#A855F7', '#06B6D4', '#EC4899'];

type Piece = { x: number; y: number; w: number; h: number; r: number; c: string; round: boolean; delay: number };

function makeConfetti(n: number, seed = 7): Piece[] {
  // Deterministic pseudo-random so the layout is stable between renders.
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const pieces: Piece[] = [];
  while (pieces.length < n) {
    const x = rnd() * 100;
    const y = rnd() * 100;
    // Keep a clear ring around the check mark (centre of the layer) so it stays readable,
    // and leave the lower band clean where the title sits.
    const dx = (x - 50) / 50;
    const dy = (y - 50) / 50;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.42) continue;
    pieces.push({
      x,
      y,
      w: 4 + rnd() * 4,
      h: 6 + rnd() * 7,
      r: rnd() * 360,
      c: CONFETTI_COLORS[Math.floor(rnd() * CONFETTI_COLORS.length)],
      round: rnd() > 0.65,
      delay: rnd() * 400,
    });
  }
  return pieces;
}

/** 12. Success State */
export default function SuccessScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { spots, currentSpot, toggleFavorite } = useApp();
  const spot = spots.find((s) => s.id === id) ?? currentSpot ?? spots[0];
  const pieces = useMemo(() => makeConfetti(56), []);

  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 5, tension: 90 }),
      Animated.timing(opacity, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [scale, opacity]);

  const savedLabel = spot ? savedLabelForSpot(spot) : '';

  return (
    <Screen scroll={false}>
      <View style={styles.center}>
        <View style={styles.checkArea}>
          <View style={styles.confettiLayer} pointerEvents="none">
            {pieces.map((p, i) => (
              <ConfettiPiece key={i} piece={p} />
            ))}
          </View>
          <Animated.View style={[styles.check, { transform: [{ scale }], opacity }]}>
            <Ionicons name="checkmark" size={46} color="#fff" />
          </Animated.View>
        </View>
        <Txt weight="bold" size={22} center style={{ marginTop: 14 }}>
          Spot Saved!
        </Txt>
        <Txt size={13} color={colors.textSecondary} center style={{ marginTop: 8 }} lineHeight={19}>
          Your parking spot has been{'\n'}successfully saved.
        </Txt>

        <Card style={styles.spotCard}>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold" size={13} numberOfLines={1}>
              {spot?.addressLine1 ?? 'Your spot'}
            </Txt>
            <Txt size={11} color={colors.textSecondary} style={{ marginTop: 3 }} numberOfLines={1}>
              {spot?.addressLine2 ?? ''}
            </Txt>
            <Txt size={11} color={colors.textMuted} style={{ marginTop: 3 }}>
              {savedLabel}
            </Txt>
          </View>
          <Pressable onPress={() => spot && toggleFavorite(spot.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Toggle favorite">
            <Ionicons name={spot?.isFavorite ? 'star' : 'star-outline'} size={18} color={spot?.isFavorite ? colors.star : colors.textMuted} />
          </Pressable>
        </Card>
      </View>

      <View style={{ paddingBottom: 8 }}>
        <Button
          title="View My Spot"
          onPress={() => (spot ? router.replace({ pathname: '/spot/[id]', params: { id: spot.id } }) : router.replace('/(tabs)/home'))}
        />
        <Button title="Done" variant="ghost" size="md" onPress={() => router.replace('/(tabs)/home')} textStyle={{ fontSize: 13 }} style={{ marginTop: 6 }} />
      </View>
    </Screen>
  );
}

function ConfettiPiece({ piece }: { piece: Piece }) {
  const fall = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fall, {
      toValue: 1,
      duration: 900,
      delay: piece.delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [fall, piece.delay]);

  const translateY = fall.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] });
  const opacity = fall.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: `${piece.x}%`,
        top: `${piece.y}%`,
        width: piece.round ? piece.w : piece.w,
        height: piece.round ? piece.w : piece.h,
        borderRadius: piece.round ? piece.w / 2 : 1.5,
        backgroundColor: piece.c,
        opacity,
        transform: [{ translateY }, { rotate: `${piece.r}deg` }],
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkArea: {
    width: 300,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confettiLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  check: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    alignSelf: 'stretch',
    marginTop: 30,
    paddingVertical: 14,
  },
});
