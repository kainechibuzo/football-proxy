import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, Feather } from '@expo/vector-icons';
import { Screen } from '@/components/Screen';
import { Button, Header, Input, Label, Txt } from '@/components/ui';
import { GoogleIcon } from '@/icons/Brand';
import { describeAuthError, normalizePhone, sendEmailOtp, sendPhoneOtp, signInWithGoogle, AuthError } from '@/lib/auth';
import { hasSupabaseConfig } from '@/lib/env';
import { colors } from '@/theme';

type Mode = 'options' | 'phone' | 'email';

/** 2. Sign-in Options — Google, phone (SMS code) and email (emailed code). */
export default function SignInScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('options');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<null | 'google' | 'code'>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: 'google' | 'code', fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (e instanceof AuthError && e.code === 'cancelled') return;
      setError(describeAuthError(e));
    } finally {
      setBusy(null);
    }
  };

  const onGoogle = () =>
    run('google', async () => {
      await signInWithGoogle();
      // Native: session is set → root guards route to onboarding/home. Web: page redirects.
    });

  const onSendPhoneCode = () =>
    run('code', async () => {
      const e164 = normalizePhone(phone);
      if (!e164) throw new AuthError('unknown', 'Enter a valid phone number, including your country code (e.g. +234…).');
      await sendPhoneOtp(e164);
      router.push({ pathname: '/verify', params: { channel: 'phone', target: e164 } });
    });

  const onSendEmailCode = () =>
    run('code', async () => {
      const value = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new AuthError('unknown', 'Enter a valid email address.');
      await sendEmailOtp(value);
      router.push({ pathname: '/verify', params: { channel: 'email', target: value } });
    });

  const title = mode === 'options' ? 'Welcome back!' : mode === 'phone' ? 'Your phone number' : 'Your email';
  const subtitle =
    mode === 'options'
      ? 'Sign in to continue'
      : mode === 'phone'
        ? 'We’ll text you a 6-digit code.'
        : 'We’ll email you a 6-digit code.';

  return (
    <Screen>
      <Header onBack={() => (mode === 'options' ? router.back() : setMode('options'))} style={{ marginHorizontal: -16 }} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.titleBlock}>
          <Txt weight="bold" size={20} center>
            {title}
          </Txt>
          <Txt size={13} color={colors.textSecondary} center style={{ marginTop: 6 }}>
            {subtitle}
          </Txt>
        </View>

        {!hasSupabaseConfig ? (
          <View style={styles.notice}>
            <Feather name="alert-triangle" size={14} color={colors.accent} style={{ marginRight: 8 }} />
            <Txt size={11} color={colors.textSecondary} style={{ flex: 1 }} lineHeight={16}>
              Sign-in is not configured for this build. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env and rebuild.
            </Txt>
          </View>
        ) : null}

        {mode === 'options' ? (
          <View>
            <Button
              title="Continue with Phone"
              icon={<Ionicons name="call" size={16} color="#fff" />}
              onPress={() => setMode('phone')}
              disabled={!!busy}
            />
            <Button
              title={busy === 'google' ? 'Signing in…' : 'Continue with Google'}
              variant="outline"
              icon={busy === 'google' ? <ActivityIndicator size="small" color={colors.primary} /> : <GoogleIcon size={18} />}
              onPress={onGoogle}
              disabled={!!busy}
              style={{ marginTop: 12 }}
            />
            <Txt size={12} color={colors.textMuted} center style={{ marginVertical: 18 }}>
              or
            </Txt>
            <Pressable onPress={() => setMode('email')} style={styles.createRow} accessibilityRole="button" accessibilityLabel="Continue with email">
              <Ionicons name="mail-outline" size={15} color={colors.primary} style={{ marginRight: 6 }} />
              <Txt size={13} weight="semibold" color={colors.primary}>
                Continue with email instead
              </Txt>
            </Pressable>
          </View>
        ) : mode === 'phone' ? (
          <View>
            <Label>Phone number</Label>
            <Input
              placeholder="+234 801 234 5678"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              autoFocus
            />
            <Txt size={11} color={colors.textMuted} style={{ marginTop: 8 }} lineHeight={16}>
              Include your country code. Standard SMS rates may apply.
            </Txt>
            <Button
              title={busy === 'code' ? 'Sending code…' : 'Send code'}
              onPress={onSendPhoneCode}
              disabled={!!busy || phone.trim().length < 6}
              style={{ marginTop: 20 }}
            />
          </View>
        ) : (
          <View>
            <Label>Email</Label>
            <Input
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              autoFocus
            />
            <Button
              title={busy === 'code' ? 'Sending code…' : 'Send code'}
              onPress={onSendEmailCode}
              disabled={!!busy || !email.includes('@')}
              style={{ marginTop: 20 }}
            />
          </View>
        )}

        {error ? (
          <View style={styles.error} accessibilityLiveRegion="polite">
            <Feather name="alert-circle" size={14} color={colors.danger} style={{ marginRight: 8 }} />
            <Txt size={12} color={colors.danger} style={{ flex: 1 }} lineHeight={17}>
              {error}
            </Txt>
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        <View style={styles.legal}>
          <Txt size={11} color={colors.textMuted} center lineHeight={16}>
            By continuing, you agree to our
          </Txt>
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            <Pressable hitSlop={4}>
              <Txt size={11} weight="semibold" color={colors.primary} lineHeight={16}>
                Terms of Service
              </Txt>
            </Pressable>
            <Txt size={11} color={colors.textMuted} lineHeight={16}>
              {' '}
              &amp;{' '}
            </Txt>
            <Pressable hitSlop={4}>
              <Txt size={11} weight="semibold" color={colors.primary} lineHeight={16}>
                Privacy Policy
              </Txt>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleBlock: { alignItems: 'center', marginTop: 22, marginBottom: 28 },
  createRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: 10,
    padding: 10,
    marginBottom: 16,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: '#FDECEC',
    borderRadius: 10,
    padding: 10,
  },
  legal: { paddingBottom: 12, paddingTop: 16 },
});
