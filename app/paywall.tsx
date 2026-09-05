import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/Screen';
import { Button, IconButton, Txt } from '@/components/ui';
import { FindrLogoMark } from '@/icons/Brand';
import { plans, proFeatures, type PlanId } from '@/data/mock';
import { useApp } from '@/store/AppStore';
import { colors, radii, shadows } from '@/theme';

function FeatureIcon({ name }: { name: (typeof proFeatures)[number]['icon'] }) {
  const c = colors.primary;
  switch (name) {
    case 'infinite':
      return <Ionicons name="infinite" size={18} color={c} />;
    case 'star':
      return <Ionicons name="star" size={16} color={c} />;
    case 'photo':
      return <Feather name="camera" size={16} color={c} />;
    default:
      return <Ionicons name="notifications" size={16} color={c} />;
  }
}

/** 13. Paywall — Findr Pro (new page) */
export default function PaywallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { selectedPlan, setSelectedPlan, upgradeToPro } = useApp();

  const plan = plans.find((p) => p.id === selectedPlan) ?? plans[1];
  const cta = plan.id === 'lifetime' ? `Get Lifetime Access · ${plan.price}` : 'Start 7‑Day Free Trial';
  const subline =
    plan.id === 'lifetime'
      ? 'One-time payment. No subscription.'
      : `Then ${plan.price}${plan.period}. Cancel anytime.`;

  const onContinue = () => {
    upgradeToPro();
    router.back();
  };

  return (
    <Screen padded={false} lightStatusBar noTopInset>
      {/* Hero */}
      <View style={[styles.hero, { paddingTop: insets.top + 6 }]}>
        <View style={styles.heroBar}>
          <IconButton onPress={() => router.back()} style={{ marginLeft: -8 }} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color="#fff" />
          </IconButton>
          <Pressable hitSlop={8} onPress={() => router.back()}>
            <Txt size={12} weight="semibold" color="rgba(255,255,255,0.9)">
              Restore
            </Txt>
          </Pressable>
        </View>
        <View style={styles.heroBody}>
          <View style={styles.logoRing}>
            <FindrLogoMark size={44} color="#fff" fill="#2A72C9" />
          </View>
          <View style={styles.proPill}>
            <Ionicons name="sparkles" size={12} color={colors.accent} />
            <Txt size={11} weight="bold" color={colors.accent} style={{ marginLeft: 5, letterSpacing: 0.6 }}>
              FINDR PRO
            </Txt>
          </View>
          <Txt weight="bold" size={22} color="#fff" center style={{ marginTop: 12 }} lineHeight={28}>
            Never lose a spot.{'\n'}Ever.
          </Txt>
          <Txt size={12} color="rgba(255,255,255,0.85)" center style={{ marginTop: 8 }} lineHeight={18}>
            Unlock everything Findr can do{'\n'}and park with total confidence.
          </Txt>
        </View>
      </View>

      <View style={styles.body}>
        {/* Features */}
        <View style={{ gap: 12 }}>
          {proFeatures.map((f) => (
            <View key={f.title} style={styles.feature}>
              <View style={styles.featureIcon}>
                <FeatureIcon name={f.icon} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="semibold" size={13}>
                  {f.title}
                </Txt>
                <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }}>
                  {f.body}
                </Txt>
              </View>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            </View>
          ))}
        </View>

        {/* Plans */}
        <Txt weight="semibold" size={12} style={{ marginTop: 22, marginBottom: 10 }}>
          Choose your plan
        </Txt>
        <View style={{ gap: 10 }}>
          {plans.map((p) => (
            <PlanOption key={p.id} plan={p} active={p.id === selectedPlan} onPress={() => setSelectedPlan(p.id)} />
          ))}
        </View>

        <View style={{ height: 22 }} />
        <Button title={cta} onPress={onContinue} icon={<Ionicons name="lock-closed" size={15} color="#fff" />} />
        <Txt size={11} color={colors.textMuted} center style={{ marginTop: 10 }}>
          {subline}
        </Txt>

        <View style={styles.legal}>
          <Pressable hitSlop={4}>
            <Txt size={10} color={colors.textMuted}>
              Terms of Service
            </Txt>
          </Pressable>
          <Txt size={10} color={colors.textMuted}>
            {'  ·  '}
          </Txt>
          <Pressable hitSlop={4}>
            <Txt size={10} color={colors.textMuted}>
              Privacy Policy
            </Txt>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

function PlanOption({ plan, active, onPress }: { plan: (typeof plans)[number]; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      style={({ pressed }) => [styles.plan, active && styles.planActive, pressed && { opacity: 0.92 }]}
    >
      <View style={[styles.radio, active && styles.radioActive]}>{active ? <View style={styles.radioDot} /> : null}</View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt weight="semibold" size={13}>
            {plan.title}
          </Txt>
          {plan.badge ? (
            <View style={styles.badge}>
              <Txt size={9} weight="bold" color="#fff">
                {plan.badge}
              </Txt>
            </View>
          ) : null}
        </View>
        {plan.note ? (
          <Txt size={11} color={colors.textSecondary} style={{ marginTop: 2 }}>
            {plan.note}
          </Txt>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Txt weight="bold" size={14}>
          {plan.price}
        </Txt>
        <Txt size={10} color={colors.textMuted}>
          {plan.period}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingBottom: 26,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBody: { alignItems: 'center', marginTop: 4 },
  logoRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    marginTop: 12,
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  featureIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
  },
  planActive: {
    borderColor: colors.primary,
    backgroundColor: '#F3F8FE',
    ...shadows.card,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: colors.primary },
  badge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  legal: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 8,
  },
});
