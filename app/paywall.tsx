import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/Screen';
import { Button, IconButton, Txt } from '@/components/ui';
import { FindrLogoMark } from '@/icons/Brand';
import { proFeatures } from '@/data/mock';
import { TRIAL_DAYS } from '@/lib/env';
import { loadPlans, placeholderPlans, purchase, purchasesAvailable, restore, type Plan, type PlanId } from '@/lib/purchases';
import { useAuth } from '@/store/AuthStore';
import { colors, radii, shadows } from '@/theme';

function notify(title: string, message: string) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

function FeatureIcon({ name }: { name: (typeof proFeatures)[number]['icon'] }) {
  const c = colors.primary;
  switch (name) {
    case 'infinite':
      return <Ionicons name="infinite" size={18} color={c} />;
    case 'pins':
      return <MaterialCommunityIcons name="map-marker-multiple" size={17} color={c} />;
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
  const { premiumSource, trialUsed, trialDaysLeft, startTrial, applyCustomerInfo, configured } = useAuth();

  const [plans, setPlans] = useState<Plan[]>(placeholderPlans);
  const [live, setLive] = useState(false);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState<null | 'trial' | 'purchase' | 'restore'>(null);

  useEffect(() => {
    let cancelled = false;
    loadPlans().then(({ plans: p, live: l }) => {
      if (cancelled) return;
      setPlans(p);
      setLive(l);
      setLoadingPlans(false);
      if (!p.some((x) => x.id === 'yearly')) setSelectedPlan(p[0]?.id ?? 'yearly');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const plan = plans.find((p) => p.id === selectedPlan) ?? plans[0];

  /**
   * Trial policy: 5 days, tied to the Supabase account, never repeatable. The trial is granted
   * server-side (start_trial RPC) — not by the store — so it cannot be restarted by reinstalling,
   * switching devices, or using a different Apple/Google account.
   */
  const canStartTrial = configured && !trialUsed && premiumSource === null;
  const onTrial = premiumSource === 'trial';

  const cta = canStartTrial
    ? `Start ${TRIAL_DAYS}‑Day Free Trial`
    : plan.id === 'lifetime'
      ? `Get Lifetime Access · ${plan.price}`
      : `Subscribe · ${plan.price}${plan.period}`;
  const subline = canStartTrial
    ? `No payment now. Then ${plan.price}${plan.period} if you subscribe. One trial per account.`
    : onTrial
      ? `Your free trial ends in ${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'}. Subscribe to keep Pro.`
      : plan.id === 'lifetime'
        ? 'One-time payment. No subscription.'
        : trialUsed
          ? 'Your free trial has been used. Cancel anytime.'
          : 'Cancel anytime.';

  const onContinue = async () => {
    if (busy) return;
    if (canStartTrial) {
      setBusy('trial');
      try {
        const { startedNow } = await startTrial();
        if (startedNow) {
          notify('Trial started', `You have Findr Pro for the next ${TRIAL_DAYS} days.`);
          router.back();
        } else {
          notify('Trial already used', 'This account has already had its free trial. Choose a plan to continue with Pro.');
        }
      } catch (e) {
        notify('Could not start trial', e instanceof Error ? e.message : 'Please try again.');
      } finally {
        setBusy(null);
      }
      return;
    }
    if (!live || !plan.pkg) {
      notify('Purchases unavailable', purchasesAvailable() ? 'The store could not be reached. Please try again later.' : 'In-app purchases need a development or store build (not Expo Go / web).');
      return;
    }
    setBusy('purchase');
    const result = await purchase(plan);
    setBusy(null);
    if (result.status === 'purchased') {
      applyCustomerInfo(result.info);
      router.back();
    } else if (result.status === 'error') {
      notify('Purchase failed', result.message);
    }
  };

  const onRestore = async () => {
    if (busy) return;
    setBusy('restore');
    const result = await restore();
    setBusy(null);
    if (result.status === 'purchased') {
      applyCustomerInfo(result.info);
      const active = Object.keys(result.info.entitlements.active).length > 0;
      notify(active ? 'Purchases restored' : 'Nothing to restore', active ? 'Your Findr Pro access is back.' : 'No previous purchases were found for this account.');
      if (active) router.back();
    } else if (result.status === 'error') {
      notify('Restore failed', result.message);
    }
  };

  return (
    <Screen padded={false} lightStatusBar noTopInset>
      {/* Hero */}
      <View style={[styles.hero, { paddingTop: insets.top + 6 }]}>
        <View style={styles.heroBar}>
          <IconButton onPress={() => router.back()} style={{ marginLeft: -8 }} accessibilityLabel="Close">
            <Ionicons name="close" size={24} color="#fff" />
          </IconButton>
          <Pressable hitSlop={8} onPress={onRestore} disabled={!!busy} accessibilityRole="button" accessibilityLabel="Restore purchases">
            <Txt size={12} weight="semibold" color="rgba(255,255,255,0.9)">
              {busy === 'restore' ? 'Restoring…' : 'Restore'}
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
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10 }}>
          <Txt weight="semibold" size={12} style={{ flex: 1 }}>
            Choose your plan
          </Txt>
          {loadingPlans ? <ActivityIndicator size="small" color={colors.primary} /> : null}
          {!loadingPlans && !live ? (
            <Txt size={10} color={colors.textMuted}>
              Prices load from the store
            </Txt>
          ) : null}
        </View>
        <View style={{ gap: 10 }}>
          {plans.map((p) => (
            <PlanOption key={p.id} plan={p} active={p.id === selectedPlan} onPress={() => setSelectedPlan(p.id)} />
          ))}
        </View>

        <View style={{ height: 22 }} />
        <Button
          title={busy === 'trial' ? 'Starting trial…' : busy === 'purchase' ? 'Processing…' : cta}
          onPress={onContinue}
          disabled={!!busy || premiumSource === 'subscription'}
          icon={<Ionicons name={canStartTrial ? 'gift' : 'lock-closed'} size={15} color="#fff" />}
        />
        <Txt size={11} color={colors.textMuted} center style={{ marginTop: 10 }} lineHeight={16}>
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

function PlanOption({ plan, active, onPress }: { plan: Plan; active: boolean; onPress: () => void }) {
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
